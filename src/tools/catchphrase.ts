/**
 * catchphrase.generate + catchphrase.callback
 * Generate short, reusable recurring bits. Store in session for callbacks.
 */

import { z } from 'zod';
import { getSession, fullTraceEnabled } from '../session.js';
import { baseSystemPrefix } from '../prompts/base.js';
import { getMoodSystemPrompt } from '../prompts/loader.js';
import { generateComedy, recordSafetyFilterFire } from '../ollama.js';
import { getModel, getProvider } from '../providers/config.js';
import type { CatchphraseCallbackResult, CatchphraseGenerateResult, Degradable, MoodStyle } from '../types.js';
import { sanitizeForPrompt, hasHarshLeak, hasSimileLeak, hasLanguageLeak } from '../validators.js';
import { buildCharacterActingBrief, resolveAutonomyMode } from '../character/director.js';
import { buildVoiceDirective } from '../character/voice-director.js';
import { maybeSynthesizeViaSidecar } from '../voice/sidecar-bridge.js';

/** Escape regex special characters in a string. */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Fully static, input-free safe catchphrases — used when a generated/persisted phrase trips the
 * terminal safety gate (slur or simile). Mirrors STATIC_SAFE_FALLBACK in validators.ts so a
 * dirty phrase is never stored or replayed.
 */
// Record<MoodStyle, string> so adding a mood fails the build until it has a static catchphrase.
const STATIC_SAFE_CATCHPHRASE: Record<MoodStyle, string> = {
  roast: 'Ship it and pray.',
  cynic: 'Of course it broke.',
  cheeky: 'Bless its little heart.',
  chaotic: 'The build weeps again.',
  zoomer: 'cooked, no cap.',
  dry: 'Noted. Moving on.',
};

/**
 * Terminal gate for catchphrases: a phrase must never reach the user (or get stored for replay via
 * callback / future prompts) if it carries a slur/simile OR has code-switched out of the Latin
 * script. Substitutes an input-free static catchphrase if it does, and reports WHY — a slur/simile
 * is a 'safety-filter' substitution, a code-switch is a 'language' conformance degrade — so the
 * caller can attribute degraded_reason correctly and bump the safety counter only for the former.
 */
function safeCatchphrase(
  mood: MoodStyle,
  phrase: string,
): { phrase: string; gated: boolean; reason?: 'safety-filter' | 'language' } {
  if (hasHarshLeak(phrase) || hasSimileLeak(phrase)) {
    return { phrase: STATIC_SAFE_CATCHPHRASE[mood], gated: true, reason: 'safety-filter' };
  }
  if (hasLanguageLeak(phrase)) {
    return { phrase: STATIC_SAFE_CATCHPHRASE[mood], gated: true, reason: 'language' };
  }
  return { phrase, gated: false };
}

const CatchphraseSchema = z.object({
  phrase: z.string().max(60),
});

const CATCHPHRASE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    phrase: {
      type: 'string',
      description: 'A short, punchy, reusable catchphrase. 3-8 words.',
    },
  },
  required: ['phrase'],
};

const CATCHPHRASE_NUM_PREDICT = 30;

/**
 * Generate a new catchphrase or return an existing one if context matches.
 */
export async function catchphraseGenerate(
  context?: string,
  autoSpeak?: boolean,
): Promise<CatchphraseGenerateResult> {
  const session = getSession();
  session.tick();
  // Snapshot mood at entry (matches roast/comic_timing) so the canned fallback and the
  // terminal-gate substitute stay in the voice that started this call.
  const mood = session.mood;

  // Check if we have an existing catchphrase that fits the context
  if (context && session.catchphrases.size > 0) {
    const lower = context.toLowerCase();
    for (const [phrase] of session.catchphrases) {
      // Never reuse a dirty stored phrase (legacy/persisted slur/simile/code-switch): skip it so we
      // fall through to a fresh, gated generation instead of replaying a banned or non-English token.
      if (hasHarshLeak(phrase) || hasSimileLeak(phrase) || hasLanguageLeak(phrase)) continue;
      // Match against ALL significant words of the stored phrase (mirrors how
      // findCallbackCandidates matches a gag tag), not just the first word — and strip trailing
      // punctuation first so a stored "cooked," still matches the context word "cooked" (tools-003).
      const words = phrase
        .toLowerCase()
        .split(/\s+/)
        .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
        .filter((w) => w.length >= 3);
      const matched = words.some((w) => new RegExp(`\\b${escapeRegex(w)}\\b`).test(lower));
      if (matched) {
        session.useCatchphrase(phrase);
        session.pushBit(phrase, 'catchphrase');
        // Trace the reuse path too (ROADMAP v2.0 "Chain Trace Tool"): no model generation ran, so
        // the gen-metadata fields are absent — validators_triggered records the reuse decision.
        session.recordTrace({
          turn: session.turn_counter,
          tool: 'catchphrase',
          mood,
          input: context ?? '',
          output: phrase,
          validators_triggered: ['reuse'],
          ...(fullTraceEnabled() ? { parsed_output: { phrase, is_fresh: false } } : {}),
        });
        const { voice, voice_directive } = buildVoiceDirective({
          mood,
          text: phrase,
          overrides: session.voice_overrides,
        });
        const audio = await maybeSynthesizeViaSidecar(voice_directive, autoSpeak);
        return {
          phrase,
          is_fresh: false,
          voice,
          voice_directive,
          ...(audio ? { audio } : {}),
        };
      }
    }
  }

  const autonomy = resolveAutonomyMode({
    sessionMode: session.autonomy_mode,
    provider: getProvider(),
    model: getModel(),
  });
  if (context) session.observeInputMotifs(context);
  const characterBrief = buildCharacterActingBrief({
    mood,
    autonomy,
    turn: session.turn_counter,
    recentDevices: session.recent_devices,
    motifs: session.session_motifs,
    characterDirection: session.character_direction,
  });

  const systemPrompt = [
    baseSystemPrefix(),
    getMoodSystemPrompt(mood),
    characterBrief,
    `\nCATCHPHRASE MODE: Generate a short, reusable catchphrase or recurring bit. 3-8 words. Make it punchy, memorable, and repeatable. It should work as a running gag that gets funnier with repetition.`,
    `\nSESSION CONTEXT:\n${session.stateSummary()}`,
  ]
    .filter((s) => s.length > 0)
    .join('\n\n');

  const contextLine = context ? `\nContext: ${sanitizeForPrompt(context)}` : '';
  const userPrompt = `Generate a catchphrase for this session. 3-8 words, punchy, reusable.${contextLine}

Respond with JSON only.`;

  const fallback: z.infer<typeof CatchphraseSchema> = {
    phrase: STATIC_SAFE_CATCHPHRASE[mood],
  };

  const result = await generateComedy<z.infer<typeof CatchphraseSchema>>(
    {
      systemPrompt,
      userPrompt,
      schema: CatchphraseSchema,
      jsonSchema: CATCHPHRASE_JSON_SCHEMA,
      numPredict: CATCHPHRASE_NUM_PREDICT,
    },
    fallback,
  );

  // Terminal safety gate: re-check the generated phrase BEFORE it is stored (useCatchphrase /
  // pushBit), so a slur/simile can never be persisted and replayed by callback or future
  // prompts. A gated phrase collapses to a static input-free catchphrase. Backend-down results
  // skip validator retries (none exist here) and go straight to this gate.
  const gate = safeCatchphrase(mood, result.data.phrase);
  // Only a SAFETY substitution bumps the safety-filter counter; a language substitution is a
  // conformance degrade tracked via degraded_reason only.
  if (gate.gated && gate.reason === 'safety-filter') recordSafetyFilterFire();
  const phrase = gate.phrase;
  const degraded: Degradable = gate.gated
    ? { degraded: true, degraded_reason: gate.reason }
    : result.fallback_reason
      ? { degraded: true, degraded_reason: result.fallback_reason }
      : {};

  // Record ONE forensic trace entry for this generation (ROADMAP v2.0 "Chain Trace Tool"). Light
  // fields always; heavy fields only under SENSOR_HUMOR_FULL_TRACE. Captured once here since both
  // the reuse-of-generated and fresh branches below store + return the same `phrase`.
  session.recordTrace({
    turn: session.turn_counter,
    tool: 'catchphrase',
    mood,
    input: context ?? '',
    output: phrase,
    prompt_fingerprint: result.prompt_fingerprint,
    retries: result.retries,
    validators_triggered: gate.gated ? ['terminal-gate'] : [],
    degraded_reason: degraded.degraded_reason,
    latency_ms: result.latency_ms,
    ...(fullTraceEnabled()
      ? {
          prompt_text: `${systemPrompt}\n\n${userPrompt}`,
          raw_output: result.raw_output,
          parsed_output: { phrase },
        }
      : {}),
  });

  // Canned lines (backend fallback or a terminal-gate substitute) stay out of the recall map
  // so catchphrase_callback cannot treat "Ship it and pray." / STATIC_SAFE_CATCHPHRASE as a
  // genuine most-used line. pushBit still records the turn in recent_bits.
  session.pushBit(phrase, 'catchphrase');
  const { voice, voice_directive } = buildVoiceDirective({
    mood,
    text: phrase,
    overrides: session.voice_overrides,
  });
  const audio = await maybeSynthesizeViaSidecar(voice_directive, autoSpeak);
  const audioProp = audio ? { audio } : {};
  const recallable = !result.fallback_reason && !gate.gated;
  if (!recallable) {
    return { phrase, is_fresh: true, voice, voice_directive, ...audioProp, ...degraded };
  }
  if (session.catchphrases.has(phrase)) {
    session.useCatchphrase(phrase);
    return { phrase, is_fresh: false, voice, voice_directive, ...audioProp, ...degraded };
  }
  session.useCatchphrase(phrase);

  return { phrase, is_fresh: true, voice, voice_directive, ...audioProp, ...degraded };
}

/**
 * Recall an existing catchphrase from the session.
 * Returns the most-used one, or null if none exist.
 */
export function catchphraseCallback(): CatchphraseCallbackResult | null {
  const session = getSession();

  if (session.catchphrases.size === 0) return null;

  // Find the most-used CLEAN catchphrase. Dirty phrases (persisted/legacy slur/simile/code-switch)
  // are skipped during the max scan (mirrors how catchphraseGenerate skips dirty stored phrases).
  // This closes a session-long livelock (tools-001): if a dirty phrase were selected, useCatchphrase
  // would bump ITS count every call, keeping it the map maximum forever, so the user would never
  // recall a real phrase again. Skipping it here means its count is never mutated and a clean
  // phrase surfaces.
  let bestPhrase = '';
  let bestCount = 0;
  let skippedSafety = false;
  for (const [phrase, count] of session.catchphrases) {
    if (hasHarshLeak(phrase) || hasSimileLeak(phrase)) {
      skippedSafety = true;
      continue;
    }
    if (hasLanguageLeak(phrase)) continue;
    if (count > bestCount) {
      bestPhrase = phrase;
      bestCount = count;
    }
  }

  // No clean phrase exists (every stored phrase is dirty): return an input-free static safe line
  // WITHOUT mutating any count — do not call useCatchphrase, so no dirty phrase's count is bumped.
  // Language-only stores are a conformance degrade ('language'), not a slur hit — do not bump the
  // safety-filter counter. Mixed or safety-only stores stay 'safety-filter'.
  if (bestPhrase === '') {
    const reason: 'safety-filter' | 'language' = skippedSafety ? 'safety-filter' : 'language';
    if (reason === 'safety-filter') recordSafetyFilterFire();
    const safe = STATIC_SAFE_CATCHPHRASE[session.mood];
    session.pushBit(safe, 'catchphrase');
    session.tick();
    const { voice, voice_directive } = buildVoiceDirective({
      mood: session.mood,
      text: safe,
      overrides: session.voice_overrides,
    });
    return {
      phrase: safe,
      use_count: 0,
      voice,
      voice_directive,
      degraded: true,
      degraded_reason: reason,
    };
  }

  // Only mutate the phrase we ACTUALLY return, so use_count always describes the returned phrase
  // (tools-001b). bestPhrase is already clean (dirty entries were skipped above), so the terminal
  // gate below cannot fire on it — the gate is retained as defense-in-depth only.
  const newCount = session.useCatchphrase(bestPhrase);
  const gate = safeCatchphrase(session.mood, bestPhrase);
  // bestPhrase was already filtered clean above, so this is defense-in-depth. Attribute by reason
  // and bump the safety counter only for a genuine safety substitution, not a language one.
  if (gate.gated && gate.reason === 'safety-filter') recordSafetyFilterFire();
  session.pushBit(gate.phrase, 'catchphrase');
  session.tick();

  const { voice, voice_directive } = buildVoiceDirective({
    mood: session.mood,
    text: gate.phrase,
    overrides: session.voice_overrides,
  });
  return {
    phrase: gate.phrase,
    use_count: newCount,
    voice,
    voice_directive,
    ...(gate.gated ? { degraded: true, degraded_reason: gate.reason } : {}),
  };
}
