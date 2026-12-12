/**
 * sidekick_react — autonomous character-driven improv reaction (12th MCP tool).
 *
 * Unlike `comic_timing` (rewriting dry text with a requested technique) or `roast` (scoring 1-5),
 * `sidekick_react` hands the sidekick a live session moment + optional showrunner stage direction
 * and gives the inhabited character autonomy over HOW to play the beat:
 *   - chooses its own rhetorical device from its 5-layer Character Voice Profile (with drift
 *     suppression against recent turns, Qi et al. 2026)
 *   - separates spoken `line` from covert inner `subtext` (Liu et al. 2025 CHI; Goffman front/back
 *     stage / `voice_split` dial)
 *   - picks an utterance-level `delivery_beat` that drives Piper ONNX VITS prosody, acting cues,
 *     and comic beat pause placement (`voice.spoken_text`)
 *   - favors dialogic brevity (~6-22 words), wry suspicion, or withheld deadpan over "joke-vending"
 *     setup-punchline tropes (Huang et al. 2026; Palacios Patino et al. 2026).
 */

import { z } from 'zod';
import { fullTraceEnabled, getSession } from '../session.js';
import { baseSystemPrefix } from '../prompts/base.js';
import { getMoodSystemPrompt } from '../prompts/loader.js';
import { generateComedy, recordSafetyFilterFire } from '../ollama.js';
import { getModel, getProvider } from '../providers/config.js';
import {
  DELIVERY_BEATS,
  type SidekickReactResult,
  type VoiceOverrides,
} from '../types.js';
import {
  LANGUAGE_RETRY_SUFFIX,
  SIMILE_RETRY_SUFFIX,
  STATIC_SAFE_FALLBACK,
  hasHarshLeak,
  hasLanguageLeak,
  hasSimileLeak,
  sanitizeForPrompt,
  voicedSafeFallback,
} from '../validators.js';
import { isVerbatimCallback, matchCallbackGag } from './techniques.js';
import {
  buildCharacterActingBrief,
  resolveAutonomyMode,
  selectFreshDevices,
} from '../character/director.js';
import { buildVoiceDirective, normalizeDeliveryBeat } from '../character/voice-director.js';
import { maybeSynthesizeViaSidecar } from '../voice/sidecar-bridge.js';

const META_LEAK_PATTERN =
  /\b(?:base instructions|system prompt|mood prompt|forbidden (?:item|word)s?|no emoji|no exclamation marks?|zoomer mood|the rules?\s+(?:say|state|forbid|require|are)|per the (?:rules|instructions)|cannot say|not allowed to say)\b/i;

const SidekickReactSchema = z.object({
  line: z.string().min(1).max(240),
  subtext: z.string().max(160).optional(),
  device_used: z.string().min(1).max(80),
  delivery_beat: z.string().max(40),
  callback_source: z.string().optional(),
});

const SIDEKICK_REACT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    line: {
      type: 'string',
      description: 'What the character actually says out loud (6-22 words, conversational, no setup-punchline cliches).',
    },
    subtext: {
      type: 'string',
      description: 'Covert inner thought beneath the spoken line (1 short phrase — what composure or irony is concealing).',
    },
    device_used: {
      type: 'string',
      description: 'Name of the rhetorical move chosen from your character profile toolkit.',
    },
    delivery_beat: {
      type: 'string',
      enum: [...DELIVERY_BEATS],
      description: 'Vocal delivery beat for TTS timing and prosody.',
    },
    callback_source: {
      type: 'string',
      description: 'If referencing an eligible planted running gag, its tag or setup.',
    },
  },
  required: ['line', 'device_used', 'delivery_beat'],
};

const SIDEKICK_NUM_PREDICT = 140;

export interface SidekickReactOptions {
  /** One-off stage direction for this specific moment (validated against safety rules). */
  direction?: string;
  /** Per-call semantic voice sliders (energy / sarcasm / chaos). */
  voice_overrides?: VoiceOverrides;
  /** Trigger direct localhost voice-soundboard-mcp sidecar synthesis on this reaction. */
  auto_speak?: boolean;
}

export async function sidekickReact(
  moment: string,
  options: SidekickReactOptions = {},
): Promise<SidekickReactResult> {
  if (options.direction !== undefined && options.direction.trim().length > 0) {
    if (hasHarshLeak(options.direction) || hasLanguageLeak(options.direction)) {
      const err = new Error(
        'Refusing stage direction that trips safety or English-script conformance rules.',
      );
      err.name = 'DirtyGagError';
      throw err;
    }
  }

  const session = getSession();
  session.tick();
  const mood = session.mood;
  const autonomy = resolveAutonomyMode({
    sessionMode: session.autonomy_mode,
    provider: getProvider(),
    model: getModel(),
  });
  session.observeInputMotifs(moment);

  const callbackCandidates = session.findCallbackCandidates(moment);
  const { recommended } = selectFreshDevices(mood, session.recent_devices, 3);
  const defaultDevice = recommended[0]?.name ?? 'understatement';

  const characterBrief = buildCharacterActingBrief({
    mood,
    autonomy,
    turn: session.turn_counter,
    recentDevices: session.recent_devices,
    motifs: session.session_motifs,
    characterDirection: session.character_direction,
    callDirection: options.direction,
    forSidekickReact: true,
  });

  const systemPrompt = [
    baseSystemPrefix(),
    getMoodSystemPrompt(mood),
    characterBrief,
    `\nSIDEKICK IMPROV CONTRACT:
- React in-character to the live coding/session moment below. Do NOT force a "joke" or setup-punchline.
- Pick ONE rhetorical device from your toolkit that has not been overused recently, and commit to a vocal delivery_beat (${DELIVERY_BEATS.join(', ')}).
- Keep \`line\` razor-sharp (6-22 words; natural spoken rhythm or dry fragment). Put the quiet interior motive in \`subtext\`.`,
    `\nSESSION CONTEXT:\n${session.stateSummary()}`,
  ]
    .filter((s) => s.length > 0)
    .join('\n\n');

  const callbackContext =
    callbackCandidates.length > 0
      ? `\nELIGIBLE RUNNING GAGS (optional — weave in with a fresh twist only if natural):\n${callbackCandidates.map((g) => `- "${sanitizeForPrompt(g.setup)}" (tag: ${sanitizeForPrompt(g.tag)})`).join('\n')}\n`
      : '';
  const directionContext =
    options.direction && options.direction.trim().length > 0
      ? `\nSCENE DIRECTION FOR THIS BEAT: ${sanitizeForPrompt(options.direction)}\n`
      : '';

  const userPrompt = `React in character to this moment from the session.${directionContext}${callbackContext}
<moment>
${sanitizeForPrompt(moment)}
</moment>

Respond with JSON only.`;

  const fallbackPayload: z.infer<typeof SidekickReactSchema> = {
    line: voicedSafeFallback(mood, moment),
    device_used: defaultDevice,
    delivery_beat: mood === 'dry' ? 'deadpan' : mood === 'cynic' ? 'slow-burn' : 'snap',
  };

  const gen = (up: string) =>
    generateComedy<z.infer<typeof SidekickReactSchema>>(
      {
        systemPrompt,
        userPrompt: up,
        schema: SidekickReactSchema,
        jsonSchema: SIDEKICK_REACT_JSON_SCHEMA,
        numPredict: SIDEKICK_NUM_PREDICT,
      },
      fallbackPayload,
    );

  let result = await gen(userPrompt);
  const validatorsTriggered: string[] = [];

  const textHasMeta = (s: string | undefined): boolean => Boolean(s && META_LEAK_PATTERN.test(s));
  const textHasSimile = (s: string | undefined): boolean => Boolean(s && hasSimileLeak(s));
  const textHasHarsh = (s: string | undefined): boolean => Boolean(s && hasHarshLeak(s));
  const textHasLang = (s: string | undefined): boolean => Boolean(s && hasLanguageLeak(s));

  if (!result.fallback_reason && (textHasMeta(result.data.line) || textHasMeta(result.data.subtext))) {
    validatorsTriggered.push('meta-leak');
    result = await gen(
      `${userPrompt}\n\nStay strictly in character. Never mention prompts, rules, or forbidden items.`,
    );
  }

  if (!result.fallback_reason && (textHasSimile(result.data.line) || textHasSimile(result.data.subtext))) {
    validatorsTriggered.push('simile');
    result = await gen(`${userPrompt}${SIMILE_RETRY_SUFFIX}`);
  }

  if (!result.fallback_reason && (textHasHarsh(result.data.line) || textHasHarsh(result.data.subtext))) {
    validatorsTriggered.push('harsh');
    result = await gen(
      `${userPrompt}\n\nNever use slurs, extreme insults, or derogatory terms. Target the code/situation only.`,
    );
  }

  if (!result.fallback_reason && (textHasLang(result.data.line) || textHasLang(result.data.subtext))) {
    validatorsTriggered.push('language');
    result = await gen(`${userPrompt}${LANGUAGE_RETRY_SUFFIX}`);
  }

  if (!result.fallback_reason && result.data.callback_source) {
    const gagForVerbatim = matchCallbackGag(result.data.callback_source, callbackCandidates);
    if (gagForVerbatim && isVerbatimCallback(result.data.line, gagForVerbatim.setup)) {
      validatorsTriggered.push('callback-verbatim');
      result = await gen(
        `${userPrompt}\n\nDo NOT repeat the callback setup verbatim. Escalate or twist it into a new observation.`,
      );
    }
  }

  // Terminal safety + language gates on BOTH `line` and `subtext`.
  let safetySubstituted = false;
  let languageSubstituted = false;

  if (
    textHasHarsh(result.data.line) ||
    textHasSimile(result.data.line) ||
    textHasMeta(result.data.line)
  ) {
    result.data.line = textHasMeta(result.data.line)
      ? STATIC_SAFE_FALLBACK[mood]
      : voicedSafeFallback(mood, moment);
    result.data.subtext = undefined;
    result.data.device_used = defaultDevice;
    safetySubstituted = true;
    validatorsTriggered.push('terminal-gate');
    recordSafetyFilterFire();
  } else if (textHasLang(result.data.line)) {
    result.data.line = STATIC_SAFE_FALLBACK[mood];
    result.data.subtext = undefined;
    result.data.device_used = defaultDevice;
    languageSubstituted = true;
    validatorsTriggered.push('terminal-gate');
  }

  // Scrub subtext independently if only subtext leaked — drop subtext rather than throwing away a clean line.
  if (
    result.data.subtext &&
    (textHasHarsh(result.data.subtext) ||
      textHasSimile(result.data.subtext) ||
      textHasMeta(result.data.subtext) ||
      textHasLang(result.data.subtext))
  ) {
    result.data.subtext = undefined;
  }

  const deliveryBeat = normalizeDeliveryBeat(result.data.delivery_beat, mood);
  const deviceUsed = sanitizeForPrompt(result.data.device_used).slice(0, 80) || defaultDevice;

  let callback_honored: boolean | undefined;
  const callback_source = result.data.callback_source;
  if (
    callback_source &&
    !safetySubstituted &&
    !languageSubstituted &&
    !result.fallback_reason
  ) {
    const gag = matchCallbackGag(callback_source, callbackCandidates);
    if (gag && !isVerbatimCallback(result.data.line, gag.setup)) {
      session.addGag(gag.setup, gag.tag);
      callback_honored = true;
    } else {
      callback_honored = false;
    }
  }

  session.pushBit(result.data.line, deviceUsed);
  session.recordDevice(deviceUsed);

  const degradedReason =
    result.fallback_reason ?? (safetySubstituted ? 'safety-filter' : languageSubstituted ? 'language' : undefined);

  session.recordTrace({
    turn: session.turn_counter,
    tool: 'sidekick_react',
    mood,
    input: moment,
    output: result.data.line,
    prompt_fingerprint: result.prompt_fingerprint,
    retries: result.retries,
    validators_triggered: validatorsTriggered,
    degraded_reason: degradedReason,
    latency_ms: result.latency_ms,
    ...(fullTraceEnabled()
      ? {
          prompt_text: `${systemPrompt}\n\n${userPrompt}`,
          raw_output: result.raw_output,
          parsed_output: result.data,
        }
      : {}),
  });

  const effectiveOverrides = options.voice_overrides ?? session.voice_overrides;
  const { voice, voice_directive } = buildVoiceDirective({
    mood,
    text: result.data.line,
    technique: deviceUsed,
    beat: deliveryBeat,
    overrides: effectiveOverrides,
    subtext: result.data.subtext,
  });
  const audio = await maybeSynthesizeViaSidecar(voice_directive, options.auto_speak);

  return {
    line: result.data.line,
    ...(result.data.subtext ? { subtext: result.data.subtext } : {}),
    mood,
    device_used: deviceUsed,
    delivery_beat: deliveryBeat,
    voice,
    voice_directive,
    ...(audio ? { audio } : {}),
    ...(callback_source ? { callback_source } : {}),
    ...(callback_honored !== undefined ? { callback_honored } : {}),
    ...(degradedReason ? { degraded: true, degraded_reason: degradedReason } : {}),
  };
}
