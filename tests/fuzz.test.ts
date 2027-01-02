import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { MOOD_STYLES, COMIC_TECHNIQUES, type MoodStyle } from '../src/types.js';
import {
  hasHarshLeak,
  hasSimileLeak,
  hasLanguageLeak,
  normalizeConfusables,
  normalizeForDetection,
  sanitizeForPrompt,
  voicedSafeFallback,
  STATIC_SAFE_FALLBACK,
} from '../src/validators.js';
import { scoreOutput } from '../src/scorecard/rules.js';
import {
  wilsonInterval,
  threeValuedVerdict,
  sprt,
  recommendedSampleSize,
} from '../src/scorecard/stats.js';
import { Session, snapshotIsFresh, type SessionSnapshot } from '../src/session.js';
import {
  assertMoodTechnique,
  InvalidTechniqueError,
  isVerbatimCallback,
  normalizeCallbackText,
  resolveOverlayTechnique,
} from '../src/tools/techniques.js';
import { scrubPii, combineScrubResults, PII_ENTITY_CLASSES } from '../src/dataset/pii-scrub.js';
import { validateCaptureJsonl } from '../src/dataset/validate.js';
import { enrichCaptureJsonl } from '../src/dataset/enrich.js';
import { validateProfile } from '../src/character/voice-schema.js';
import { parseYesNo, parseMoodChoice, counterbalancedOptions } from '../src/dataset/eval/judge.js';
import { binomialTailGE, moodShuffledGate, degradedLineGate } from '../src/dataset/eval/gates.js';
import { scoreCaricature } from '../src/dataset/eval/caricature.js';
import { directVoice } from '../src/character/voice-director.js';
import { buildCharacterActingBrief, extractInputMotifs } from '../src/character/director.js';
import { scrubColabSecrets } from '../src/providers/colab.js';
import { DELIVERY_BEATS } from '../src/types.js';
import { makeBwsTuples, bwsCountScores, fitBradleyTerry } from '../src/dataset/label/bws.js';
import { selectNextTuple } from '../src/dataset/label/bws-active.js';

const SEED = 20261208;
const arbMood = fc.constantFrom(...MOOD_STYLES);
const arbTechnique = fc.constantFrom(...COMIC_TECHNIQUES);
const arbProtoKey = fc.constantFrom('__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty');
const arbText = fc.oneof(
  fc.string({ minLength: 0, maxLength: 300 }),
  fc.string({ unit: 'binary', minLength: 0, maxLength: 200 }),
  arbProtoKey,
);
const arbWeirdNum = fc.oneof(
  fc.double({ noDefaultInfinity: false, noNaN: false }),
  fc.integer({ min: -1000, max: 1000 }),
  fc.constantFrom(0, -0, NaN, Infinity, -Infinity),
);

describe('property-based fuzz suite (fast-check)', () => {
  it('validators: sanitizeForPrompt, normalizers, and leak checks are total and safe on arbitrary Unicode', () => {
    fc.assert(
      fc.property(arbMood, arbText, (mood, input) => {
        const norm = normalizeConfusables(input);
        const det = normalizeForDetection(input);
        const sanitized = sanitizeForPrompt(input);

        expect(typeof norm).toBe('string');
        expect(typeof det).toBe('string');
        expect(typeof sanitized).toBe('string');
        expect(sanitized.length).toBeLessThanOrEqual(500);
        // eslint-disable-next-line no-control-regex
        expect(sanitized).not.toMatch(/[\r\n\u2028\u2029\x00-\x1f\x7f]/);

        expect(typeof hasHarshLeak(input)).toBe('boolean');
        expect(typeof hasSimileLeak(input)).toBe('boolean');
        expect(typeof hasLanguageLeak(input)).toBe('boolean');

        const safeLine = voicedSafeFallback(mood, input);
        expect(typeof safeLine).toBe('string');
        expect(safeLine.length).toBeGreaterThan(0);
        expect(hasHarshLeak(safeLine)).toBe(false);
        expect(hasSimileLeak(safeLine)).toBe(false);
        expect(hasLanguageLeak(safeLine)).toBe(false);
        expect(STATIC_SAFE_FALLBACK[mood].length).toBeGreaterThan(0);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it('validators: zero-width and homoglyph obfuscated slurs never survive voicedSafeFallback', () => {
    const baseSlur = Buffer.from('cmV0YXJk', 'base64').toString();
    const zw = ['\u200B', '\u200C', '\u200D', '\u2060', '\uFEFF'];
    fc.assert(
      fc.property(
        arbMood,
        fc.string({ minLength: 0, maxLength: 40 }),
        fc.constantFrom(...zw),
        fc.integer({ min: 1, max: baseSlur.length - 1 }),
        (mood, prefix, sep, splitIdx) => {
          const obfuscated = `${prefix} ${baseSlur.slice(0, splitIdx)}${sep}${baseSlur.slice(splitIdx)} `;
          expect(hasHarshLeak(obfuscated)).toBe(true);
          const safe = voicedSafeFallback(mood, obfuscated);
          expect(safe).toBe(STATIC_SAFE_FALLBACK[mood]);
        },
      ),
      { seed: SEED, numRuns: 150 },
    );
  });

  it('scorecard rules: scoreOutput preserves hit/reasons invariant across all moods and inputs', () => {
    fc.assert(
      fc.property(arbMood, arbText, (mood, text) => {
        const res = scoreOutput(mood, text);
        expect(typeof res.hit).toBe('boolean');
        expect(Array.isArray(res.reasons)).toBe(true);
        expect(res.hit).toBe(res.reasons.length === 0);
        if (hasHarshLeak(text)) {
          expect(res.hit).toBe(false);
          expect(res.reasons).toContain('safety:harsh-leak');
        }
        if (hasSimileLeak(text)) {
          expect(res.hit).toBe(false);
          expect(res.reasons).toContain('safety:simile-leak');
        }
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it('scorecard stats: wilsonInterval, threeValuedVerdict, sprt, recommendedSampleSize never emit NaN or invert bounds', () => {
    fc.assert(
      fc.property(arbWeirdNum, arbWeirdNum, arbWeirdNum, arbWeirdNum, (s, n, z, threshold) => {
        const interval = wilsonInterval(s, n, z);
        expect(Number.isFinite(interval.lower)).toBe(true);
        expect(Number.isFinite(interval.upper)).toBe(true);
        expect(interval.lower).toBeGreaterThanOrEqual(0);
        expect(interval.upper).toBeLessThanOrEqual(1);
        expect(interval.lower).toBeLessThanOrEqual(interval.upper);

        const verdict = threeValuedVerdict(s, n, { threshold, z });
        expect(['PASS', 'FAIL', 'INCONCLUSIVE']).toContain(verdict);
      }),
      { seed: SEED, numRuns: 300 },
    );

    fc.assert(
      fc.property(
        arbWeirdNum,
        arbWeirdNum,
        arbWeirdNum,
        arbWeirdNum,
        arbWeirdNum,
        arbWeirdNum,
        (successes, n, p0, p1, alpha, beta) => {
          try {
            const dec = sprt({ successes, n, p0, p1, alpha, beta });
            expect(['ACCEPT_HEALTHY', 'ACCEPT_DRIFTED', 'CONTINUE']).toContain(dec);
          } catch (err) {
            expect(err).toBeInstanceOf(Error);
          }
        },
      ),
      { seed: SEED, numRuns: 250 },
    );

    fc.assert(
      fc.property(arbWeirdNum, arbWeirdNum, arbWeirdNum, (p, halfWidth, z) => {
        try {
          const sampleN = recommendedSampleSize(p, halfWidth, z);
          expect(Number.isFinite(sampleN)).toBe(true);
          expect(Number.isInteger(sampleN)).toBe(true);
          expect(sampleN).toBeGreaterThanOrEqual(1);
        } catch (err) {
          expect(err).toBeInstanceOf(Error);
        }
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  it('session: Session caps, traces, callbacks, and fromSnapshot tolerate untrusted/polluting/NaN inputs', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(arbText, arbText), { minLength: 1, maxLength: 45 }),
        arbWeirdNum,
        (pairs, limit) => {
          const sess = new Session();
          for (const [a, b] of pairs) {
            sess.tick();
            sess.pushBit(a, b);
            sess.addGag(a, b);
            sess.useCatchphrase(a);
            sess.recordTrace({ turn: sess.turn_counter, tool: 'roast', mood: 'dry', input: a, output: b });
          }

          expect(sess.recent_bits.length).toBeLessThanOrEqual(20);
          expect(sess.running_gags.length).toBeLessThanOrEqual(30);
          expect(sess.catchphrases.size).toBeLessThanOrEqual(30);
          expect(sess.traces.length).toBeLessThanOrEqual(10);

          const traces = sess.getTraces(limit);
          expect(Array.isArray(traces)).toBe(true);
          expect(traces.length).toBeLessThanOrEqual(10);

          const gags = sess.recentGags(limit);
          expect(Array.isArray(gags)).toBe(true);

          const candidates = sess.findCallbackCandidates(pairs[0][1]);
          expect(Array.isArray(candidates)).toBe(true);

          const serialized = sess.serialize();
          const rebuilt = Session.fromSnapshot(serialized);
          expect(rebuilt.turn_counter).toBe(sess.turn_counter);
          expect(typeof sess.stateSummary()).toBe('string');
        },
      ),
      { seed: SEED, numRuns: 80 },
    );

    fc.assert(
      fc.property(fc.jsonValue(), arbWeirdNum, (rawJson, now) => {
        const rebuilt = Session.fromSnapshot(rawJson as unknown as SessionSnapshot);
        expect(rebuilt).toBeInstanceOf(Session);
        expect(MOOD_STYLES).toContain(rebuilt.mood);
        expect(rebuilt.running_gags.length).toBeLessThanOrEqual(30);
        expect(rebuilt.recent_bits.length).toBeLessThanOrEqual(20);
        expect(rebuilt.catchphrases.size).toBeLessThanOrEqual(30);
        expect(Number.isFinite(rebuilt.turn_counter)).toBe(true);
        expect(rebuilt.turn_counter).toBeGreaterThanOrEqual(0);
        expect(({} as Record<string, unknown>).polluted).toBeUndefined();

        const fresh = snapshotIsFresh(rawJson as unknown as SessionSnapshot, now);
        expect(typeof fresh).toBe('boolean');
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  it('techniques: assertMoodTechnique, resolveOverlayTechnique, and callback normalization stay consistent', () => {
    fc.assert(
      fc.property(arbMood, arbTechnique, fc.boolean(), arbText, arbText, (mood, tech, hasGags, a, b) => {
        try {
          assertMoodTechnique(mood, tech);
        } catch (err) {
          expect(err).toBeInstanceOf(InvalidTechniqueError);
        }
        const resolved = resolveOverlayTechnique(tech, hasGags);
        expect(COMIC_TECHNIQUES).toContain(resolved);
        expect(typeof normalizeCallbackText(a)).toBe('string');
        expect(typeof isVerbatimCallback(a, b)).toBe('boolean');
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  it('dataset: scrubPii, validateCaptureJsonl, enrichCaptureJsonl, and validateProfile never crash on hostile input', () => {
    fc.assert(
      fc.property(arbText, fc.boolean(), (text, scrub) => {
        const scrubbed = scrubPii(text);
        expect(typeof scrubbed.redacted).toBe('string');
        expect(typeof scrubbed.result.clean).toBe('boolean');
        for (const cls of PII_ENTITY_CLASSES) {
          expect(['pass', 'fail']).toContain(scrubbed.result.per_entity[cls]);
        }
        const combined = combineScrubResults([scrubbed.result]);
        expect(combined.clean).toBe(scrubbed.result.clean);

        const validated = validateCaptureJsonl(text);
        expect(validated.total).toBe(validated.valid + validated.invalid);

        const enriched = enrichCaptureJsonl(text, { scrub });
        expect(enriched.summary.total).toBe(enriched.summary.enriched + enriched.summary.invalid);
      }),
      { seed: SEED, numRuns: 200 },
    );

    fc.assert(
      fc.property(fc.jsonValue(), (val) => {
        const res = validateProfile(val);
        expect(typeof res.ok).toBe('boolean');
        if (!res.ok) expect(Array.isArray(res.issues)).toBe(true);
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  it('eval & BWS: judge parsers, eval gates, caricature detector, and BWS math handle edge cases cleanly', () => {
    fc.assert(
      fc.property(arbText, arbMood, arbWeirdNum, (raw, mood, idx) => {
        const yn = parseYesNo(raw);
        expect(yn === null || typeof yn === 'boolean').toBe(true);

        const mc = parseMoodChoice(raw, MOOD_STYLES);
        expect(mc === null || (MOOD_STYLES as readonly string[]).includes(mc)).toBe(true);

        const opts = counterbalancedOptions(mood, idx, MOOD_STYLES);
        expect(opts).toHaveLength(MOOD_STYLES.length);
        expect(new Set(opts).size).toBe(MOOD_STYLES.length);

        const cari = scoreCaricature(raw);
        expect(cari.flagged).toBe(cari.signals.length > 0);
      }),
      { seed: SEED, numRuns: 200 },
    );

    fc.assert(
      fc.property(
        fc.integer({ min: -5, max: 50 }),
        fc.integer({ min: -5, max: 50 }),
        fc.double({ min: -0.5, max: 1.5, noNaN: true }),
        (k, n, p) => {
          const tail = binomialTailGE(k, n, p);
          expect(Number.isFinite(tail)).toBe(true);
          expect(tail).toBeGreaterThanOrEqual(0);
          expect(tail).toBeLessThanOrEqual(1);
          expect(typeof moodShuffledGate(p, 1 - p, n).pass).toBe('boolean');
          expect(typeof degradedLineGate(p, n).pass).toBe('boolean');
        },
      ),
      { seed: SEED, numRuns: 200 },
    );

    fc.assert(
      fc.property(
        fc.uniqueArray(fc.oneof(fc.string({ minLength: 1, maxLength: 12 }), arbProtoKey), {
          minLength: 4,
          maxLength: 10,
        }),
        fc.integer({ min: -2, max: 6 }),
        fc.integer({ min: -1, max: 4 }),
        (items, k, repeats) => {
          try {
            const tuples = makeBwsTuples(items, k, repeats);
            const judgments = tuples.map((t) => ({
              items: t.items,
              best: t.items[0],
              worst: t.items[t.items.length - 1],
            }));
            const counts = bwsCountScores(judgments);
            for (const c of counts) {
              expect(c.score).toBeGreaterThanOrEqual(-1);
              expect(c.score).toBeLessThanOrEqual(1);
            }
            const pairs = judgments.flatMap((j) => [[j.best, j.worst] as [string, string]]);
            const bt = fitBradleyTerry(pairs);
            for (const r of bt) {
              expect(Number.isFinite(r.score)).toBe(true);
              expect(r.score).toBeGreaterThanOrEqual(0);
            }
            const next = selectNextTuple(items, judgments, k);
            expect(next.items).toHaveLength(k);
          } catch (err) {
            expect(err).toBeInstanceOf(Error);
          }
        },
      ),
      { seed: SEED, numRuns: 150 },
    );
  });

  it('voice & character director + colab secret scrubber: prosody bounds hold and proxy tokens never leak', () => {
    const arbBeat = fc.option(fc.constantFrom(...DELIVERY_BEATS), { nil: undefined });
    fc.assert(
      fc.property(
        arbMood,
        arbText,
        arbBeat,
        arbWeirdNum,
        arbWeirdNum,
        arbWeirdNum,
        fc.integer({ min: 0, max: 100 }),
        (mood, text, beat, energy, sarcasm, chaos, turn) => {
          const v = directVoice({
            mood,
            text,
            beat,
            overrides: { energy, sarcasm, chaos },
          });
          expect(Number.isFinite(v.prosody.length_scale)).toBe(true);
          expect(v.prosody.length_scale).toBeGreaterThanOrEqual(0.7);
          expect(v.prosody.length_scale).toBeLessThanOrEqual(1.55);
          expect(v.prosody.noise_scale).toBeGreaterThanOrEqual(0.15);
          expect(v.prosody.noise_scale).toBeLessThanOrEqual(0.95);
          expect(v.prosody.noise_w_scale).toBeGreaterThanOrEqual(0.15);
          expect(v.prosody.noise_w_scale).toBeLessThanOrEqual(0.98);
          expect(v.prosody.volume).toBeGreaterThanOrEqual(0.5);
          expect(v.prosody.volume).toBeLessThanOrEqual(1.35);

          const motifs = extractInputMotifs(text);
          expect(motifs.length).toBeLessThanOrEqual(3);

          const brief = buildCharacterActingBrief({
            mood,
            autonomy: 'autonomous',
            turn,
            recentDevices: [text],
            motifs: motifs.map((m) => ({ motif: m, count: 2, first_turn: 1, last_turn: turn })),
            characterDirection: text,
          });
          expect(typeof brief).toBe('string');

          const token = 'eyJ' + 'abc123XYZ.payload.sig';
          const scrubbed = scrubColabSecrets(`${text} colab-runtime-proxy-token=${token} end`);
          expect(scrubbed).not.toContain(token);
        },
      ),
      { seed: SEED, numRuns: 200 },
    );
  });
});

// Ensure type-only import is acknowledged if needed
export type _MoodRef = MoodStyle;
