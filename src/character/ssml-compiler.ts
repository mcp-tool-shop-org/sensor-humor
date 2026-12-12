/**
 * Technique- & beat-aware SSML-lite micro-timing compiler for ComedicVoiceDirective v2.
 *
 * Security contract:
 * - ALWAYS passes untrusted caller/LLM substrings through `escapeVoiceMarkup` from
 *   `@mcptoolshop/voice-soundboard-core` BEFORE wrapping in `<speak>`, `<break>`,
 *   `<prosody>`, `<emphasis>`, or `{emotion}` spans so raw `<break time="99999ms"/>`,
 *   `{manic}`, or `[boing]` strings in user/model text are neutralized as plain text.
 * - Pre-validates every emitted `<speak>...</speak>` string via `parseSsmlLite` so
 *   cumulative break limits (`SHIP_LIMITS.maxTotalBreakMs = 10_000`) and W3C percentage
 *   `<prosody rate>` attributes are guaranteed valid before leaving sensor-humor.
 */

import {
  MOOD_ACOUSTIC_PROFILES,
  escapeVoiceMarkup,
  parseSsmlLite,
  type ComedicVoiceDirective,
  type PublicEmotionSpan,
} from '@mcptoolshop/voice-soundboard-core';
import type { DeliveryBeat, MoodStyle } from '../types.js';

export interface CompiledSsmlMicroTiming {
  readonly plainText: string;
  readonly ssmlLiteText: string;
  readonly emotionSpan: PublicEmotionSpan;
  readonly prePunchBeatMs: number;
  readonly recommendSfx: boolean;
}

export interface TwoChunkDirectiveSplit {
  readonly isTwoChunk: boolean;
  readonly setupSsml: string;
  readonly setupPlainText: string;
  readonly prePunchPauseMs: number;
  readonly punchlineSsml?: string;
  readonly punchlinePlainText?: string;
}

function clampRatePct(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 100;
  return Math.max(55, Math.min(185, Math.round(ratio * 100)));
}

function emotionForMoodAndBeat(mood: MoodStyle, beat: DeliveryBeat): PublicEmotionSpan {
  if (beat === 'deadpan' || beat === 'withheld') return 'deadpan';
  if (beat === 'slow-burn') return mood === 'cynic' ? 'exasperated' : 'sarcastic';
  if (beat === 'conspiratorial') return 'smug';
  if (beat === 'escalating') return mood === 'chaotic' ? 'manic' : 'urgent';
  if (beat === 'the-tell') return mood === 'roast' ? 'sarcastic' : 'deadpan';
  return MOOD_ACOUSTIC_PROFILES[mood].emotionSpan;
}

/**
 * Locate the cleanest natural rhetorical pivot (comma, semicolon, colon, em-dash, or period)
 * inside the 32%-84% window of `raw` so setup and punchline split on real syntax, never mid-word.
 */
function findPivotIndex(raw: string): { cutIdx: number; afterIdx: number } | null {
  if (raw.length < 18) return null;
  const minIdx = Math.max(4, Math.floor(raw.length * 0.32));
  const maxIdx = Math.min(raw.length - 4, Math.floor(raw.length * 0.84));
  if (minIdx >= maxIdx) return null;

  // 1. Prefer em-dash / semicolon / colon pivot (" — ", "; ", ": ")
  let bestStrong = -1;
  let bestStrongLen = 0;
  for (let i = minIdx; i <= maxIdx; i++) {
    if (raw.slice(i, i + 3) === ' — ' || raw.slice(i, i + 3) === ' – ') {
      bestStrong = i;
      bestStrongLen = 3;
    } else if ((raw[i] === ';' || raw[i] === ':') && raw[i + 1] === ' ') {
      bestStrong = i + 1;
      bestStrongLen = 1;
    }
  }
  if (bestStrong !== -1) {
    return { cutIdx: bestStrong, afterIdx: bestStrong + bestStrongLen };
  }

  // 2. Sentence boundary inside the window (". " / "! " / "? ")
  for (let i = maxIdx; i >= minIdx; i--) {
    if ((raw[i] === '.' || raw[i] === '!' || raw[i] === '?') && raw[i + 1] === ' ') {
      return { cutIdx: i + 1, afterIdx: i + 2 };
    }
  }

  // 3. Last comma boundary inside the window (", ")
  for (let i = maxIdx; i >= minIdx; i--) {
    if (raw[i] === ',' && raw[i + 1] === ' ') {
      return { cutIdx: i + 1, afterIdx: i + 2 };
    }
  }

  return null;
}

/**
 * Try splitting a 3-item rule-of-three structure (`A, B, and C` or `A; B; C`).
 */
function splitRuleOfThree(raw: string): [string, string, string] | null {
  const semiParts = raw.split(/;\s+/).map((s) => s.trim()).filter(Boolean);
  if (semiParts.length === 3) {
    return [semiParts[0] + ';', semiParts[1] + ';', semiParts[2]];
  }
  const oxfordMatch = raw.match(/^([^,]{3,120},)\s+([^,]{3,120},?\s+(?:and|or))\s+(.{3,160})$/i);
  if (oxfordMatch) {
    return [oxfordMatch[1].trim(), oxfordMatch[2].trim(), oxfordMatch[3].trim()];
  }
  const commaParts = raw.split(/,\s+/).map((s) => s.trim()).filter(Boolean);
  if (commaParts.length === 3) {
    return [commaParts[0] + ',', commaParts[1] + ',', commaParts[2]];
  }
  return null;
}

/**
 * Compile untrusted raw comedy text into SSML-lite micro-timing annotated with `{emotion}`,
 * `<break time="..."/>`, `<prosody rate="...%">`, and `<emphasis>`.
 */
export function compileComedicSsmlLite(opts: {
  mood: MoodStyle;
  text: string;
  technique?: string;
  beat: DeliveryBeat;
  setupRateRatio?: number;
  punchlineRateRatio?: number;
}): CompiledSsmlMicroTiming {
  const cleanPlain = opts.text.replace(/\s+/g, ' ').trim();
  const profile = MOOD_ACOUSTIC_PROFILES[opts.mood];
  const emotionSpan = emotionForMoodAndBeat(opts.mood, opts.beat);
  const tech = (opts.technique ?? '').toLowerCase().trim();

  if (cleanPlain.length === 0) {
    return {
      plainText: '',
      ssmlLiteText: '<speak></speak>',
      emotionSpan,
      prePunchBeatMs: profile.prePunchBeatMs,
      recommendSfx: false,
    };
  }

  const punchPct = clampRatePct(
    opts.punchlineRateRatio ?? profile.punchlineSpeed / Math.max(0.5, profile.baseSpeed),
  );
  let body = '';
  let prePunchBeatMs = profile.prePunchBeatMs;
  let recommendSfx = false;

  if (tech === 'rule-of-three') {
    const triad = splitRuleOfThree(cleanPlain);
    if (triad) {
      const [c1, c2, c3] = triad.map((s) => escapeVoiceMarkup(s, { forSsml: true, singleLine: true }));
      prePunchBeatMs = 520;
      body = `${c1}<break time="220ms"/> ${c2}<break time="520ms"/> <prosody rate="90%"><emphasis level="strong">${c3}</emphasis></prosody>`;
    }
  } else if (tech === 'misdirection') {
    const pivot = findPivotIndex(cleanPlain);
    if (pivot) {
      const setup = escapeVoiceMarkup(cleanPlain.slice(0, pivot.cutIdx).trim(), { forSsml: true, singleLine: true });
      const punch = escapeVoiceMarkup(cleanPlain.slice(pivot.afterIdx).trim(), { forSsml: true, singleLine: true });
      prePunchBeatMs = 450;
      body = `${setup}<break time="450ms"/> <prosody rate="${Math.min(94, punchPct)}%">${punch}</prosody>`;
    }
  } else if (tech === 'understatement') {
    recommendSfx = false;
    prePunchBeatMs = Math.max(550, profile.prePunchBeatMs);
    const pivot = findPivotIndex(cleanPlain);
    if (pivot) {
      const setup = escapeVoiceMarkup(cleanPlain.slice(0, pivot.cutIdx).trim(), { forSsml: true, singleLine: true });
      const punch = escapeVoiceMarkup(cleanPlain.slice(pivot.afterIdx).trim(), { forSsml: true, singleLine: true });
      body = `${setup}<break time="${prePunchBeatMs}ms"/> <prosody rate="90%">${punch}</prosody>`;
    } else {
      const safe = escapeVoiceMarkup(cleanPlain, { forSsml: true, singleLine: true });
      body = `<prosody rate="92%">${safe}</prosody>`;
    }
  } else if (tech === 'escalation') {
    const clauses = cleanPlain
      .split(/(?<=[,;:.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (clauses.length >= 2 && clauses.length <= 5) {
      prePunchBeatMs = 180;
      const rendered = clauses.map((c, idx) => {
        const pct = Math.min(130, 100 + idx * 6);
        const safe = escapeVoiceMarkup(c, { forSsml: true, singleLine: true });
        return idx === 0 ? safe : `<prosody rate="${pct}%">${safe}</prosody>`;
      });
      body = rendered.join('<break time="180ms"/> ');
    }
  } else if (tech === 'callback') {
    const pivot = findPivotIndex(cleanPlain);
    if (pivot) {
      prePunchBeatMs = 320;
      const setup = escapeVoiceMarkup(cleanPlain.slice(0, pivot.cutIdx).trim(), { forSsml: true, singleLine: true });
      const punch = escapeVoiceMarkup(cleanPlain.slice(pivot.afterIdx).trim(), { forSsml: true, singleLine: true });
      body = `${setup}<break time="320ms"/> <emphasis level="moderate">${punch}</emphasis>`;
    }
  }

  // Beat-driven fallback when no multi-clause technique pattern matched above
  if (!body) {
    const pivot = findPivotIndex(cleanPlain);
    if (
      pivot &&
      (opts.beat === 'the-tell' ||
        opts.beat === 'withheld' ||
        opts.beat === 'slow-burn' ||
        opts.beat === 'deadpan' ||
        opts.beat === 'conspiratorial')
    ) {
      const setup = escapeVoiceMarkup(cleanPlain.slice(0, pivot.cutIdx).trim(), { forSsml: true, singleLine: true });
      const punch = escapeVoiceMarkup(cleanPlain.slice(pivot.afterIdx).trim(), { forSsml: true, singleLine: true });
      body = `${setup}<break time="${prePunchBeatMs}ms"/> <prosody rate="${punchPct}%">${punch}</prosody>`;
    } else {
      body = escapeVoiceMarkup(cleanPlain, { forSsml: true, singleLine: true });
    }
  }

  const candidateSsml = `<speak>${body}</speak>`;

  // Pre-validate against @mcptoolshop/voice-soundboard-core's SSML-lite parser & SHIP_LIMITS.
  // Fall back to a strictly escaped single-span `<speak>` if anything ever violated a limit.
  try {
    parseSsmlLite(candidateSsml);
    return {
      plainText: cleanPlain,
      ssmlLiteText: candidateSsml,
      emotionSpan,
      prePunchBeatMs,
      recommendSfx,
    };
  } catch {
    const safeFallback = `<speak>${escapeVoiceMarkup(cleanPlain, { forSsml: true, singleLine: true })}</speak>`;
    return {
      plainText: cleanPlain,
      ssmlLiteText: safeFallback,
      emotionSpan,
      prePunchBeatMs,
      recommendSfx: false,
    };
  }
}

/**
 * Split a ComedicVoiceDirective v2 into `{ setup, punchline }` chunks at the primary
 * pre-punchline `<break time="..."/>` boundary for low-TTFA two-chunk sidecar cue streaming.
 */
export function splitDirectiveTwoChunks(directive: ComedicVoiceDirective): TwoChunkDirectiveSplit {
  const plain = directive.plainText.trim();
  if (plain.length < 36) {
    return {
      isTwoChunk: false,
      setupSsml: directive.ssmlLiteText,
      setupPlainText: plain,
      prePunchPauseMs: 0,
    };
  }

  const pivot = findPivotIndex(plain);
  if (!pivot) {
    return {
      isTwoChunk: false,
      setupSsml: directive.ssmlLiteText,
      setupPlainText: plain,
      prePunchPauseMs: 0,
    };
  }

  const setupPlain = plain.slice(0, pivot.cutIdx).trim();
  const punchPlain = plain.slice(pivot.afterIdx).trim();
  if (setupPlain.length < 10 || punchPlain.length < 8) {
    return {
      isTwoChunk: false,
      setupSsml: directive.ssmlLiteText,
      setupPlainText: plain,
      prePunchPauseMs: 0,
    };
  }

  const profile = MOOD_ACOUSTIC_PROFILES[directive.mood];
  const punchPct = clampRatePct(
    (directive.prosody.punchlineRateMultiplier ?? profile.punchlineSpeed) /
      Math.max(0.5, directive.prosody.rateMultiplier),
  );
  const pauseMs = Math.max(120, Math.min(2000, directive.prosody.prePunchBeatMs ?? profile.prePunchBeatMs));

  const setupEsc = escapeVoiceMarkup(setupPlain, { forSsml: true, singleLine: true });
  const punchEsc = escapeVoiceMarkup(punchPlain, { forSsml: true, singleLine: true });

  return {
    isTwoChunk: true,
    setupPlainText: setupPlain,
    setupSsml: `<speak>${setupEsc}</speak>`,
    prePunchPauseMs: pauseMs,
    punchlinePlainText: punchPlain,
    punchlineSsml: `<speak><prosody rate="${punchPct}%">${punchEsc}</prosody></speak>`,
  };
}
