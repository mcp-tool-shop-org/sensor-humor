/**
 * Utterance-adaptive Voice & Acting Director for Piper ONNX + Kokoro (mcp-voice-soundboard).
 *
 * Research grounding:
 * - Li, Nayak & Coler 2026 (arXiv:2606.09717): slow-flat-loud prosody drives perceived sarcasm
 *   in neural TTS (beta=0.29 loudness, p<.05; slow-flat-loud vs fast-dynamic-soft beta=-0.49, p<.01),
 *   while extreme prosodic exaggeration degrades naturalness (p<.001) -> clamp deviations strictly.
 * - EMNLP 2026 cross-linguistic irony study: English sarcasm lowers mean F0 (-1.5 to -2.5 st) and
 *   compresses F0 SD, whereas tonal languages (Mandarin zf_* and zm_*) neutralize mean F0 shift to 0
 *   and express irony via pause duration (d=0.80) and contour peaks (d=0.74).
 * - Li et al. 2024 (arXiv:2408.14892): semantic-prosodic trade-off — overtly spiky text needs minimal
 *   acoustic exaggeration, whereas literal-sounding deadpan phrases signal irony through F0 span
 *   compression (noise_scale down), prolonged duration (length_scale up), and firm volume.
 * - Singh et al. 2026 (ProSarc, arXiv:2606.06168): late-utterance temporal prosodic incongruity
 *   ("the tell", peaking ~65-68% into the line) strongly separates ironic from sincere speech (d~3.3).
 * - Zhong & Wu 2026 (DOI:10.21437/SpeechProsody.2026-156) & Tatar et al. 2026
 *   (DOI:10.1017/S002510032500009X): pre-punchline pauses (+157ms) and slower pre-target syllable
 *   rate frame comic timing expectation.
 * - Wang et al. 2023 (ComedicSpeech, arXiv:2305.12200), Li et al. 2026 (arXiv:2510.07096, VITS),
 *   & Su et al. 2026 (CapTalk, arXiv:2604.08363): utterance-specific speaker-relative deviations
 *   from persona baselines outperform static voice presets (65.5% vs 34.5% preference), while
 *   over-modulating pitch variance hurts expressiveness (-0.86 Style CMOS).
 */

import {
  COMEDIC_VOICE_DIRECTIVE_SCHEMA,
  MOOD_ACOUSTIC_PROFILES,
  PIPER_SCALE_LIMITS,
  adaptProsodyForLanguage,
  clampPiperScales,
  kokoroSpeedFromLengthScale,
  validateComedicVoiceDirective,
  type ComedicVoiceDirective,
  type ProsodyEnvelope,
} from '@mcptoolshop/voice-soundboard-core';
import {
  DELIVERY_BEATS,
  MOOD_DESCRIPTIONS,
  type DeliveryBeat,
  type MoodStyle,
  type PiperProsody,
  type VoiceDirection,
  type VoiceOverrides,
} from '../types.js';
import { getCharacterProfile } from './registry.js';
import { compileComedicSsmlLite } from './ssml-compiler.js';

interface VoicePreset {
  piper_voice: string;
  kokoro_voice: string;
  character: string;
  default_beat: DeliveryBeat;
  prosody: PiperProsody;
}

/**
 * Zero-collision 6-character voice roster across both Piper ONNX and Kokoro v1.0/v1.1:
 * - dry:     en_GB-alan-medium    / bm_george  (UK Male deadpan)
 * - roast:   en_US-ryan-high      / am_fenrir  (US Male affectionate authority)
 * - chaotic: en_US-lessac-high    / af_bella   (US Female Grade A- news-anchor derailment)
 * - cheeky:  en_GB-cori-high      / bf_emma    (UK Female Grade B- conspiratorial wink)
 * - cynic:   en_US-norman-medium  / am_michael (US Male unhurried zero-surprise foreknowledge)
 * - zoomer:  en_US-kristin-medium / af_heart   (US Female Grade A high-velocity streamer)
 */
export const MOOD_VOICE_PRESETS: Readonly<Record<MoodStyle, VoicePreset>> = Object.freeze({
  dry: {
    piper_voice: MOOD_ACOUSTIC_PROFILES.dry.piper.voice,
    kokoro_voice: MOOD_ACOUSTIC_PROFILES.dry.kokoroVoice,
    character: 'Flat, weary, metronomic deadpan',
    default_beat: 'deadpan',
    prosody: {
      length_scale: MOOD_ACOUSTIC_PROFILES.dry.piper.lengthScale,
      noise_scale: MOOD_ACOUSTIC_PROFILES.dry.piper.noiseScale,
      noise_w_scale: MOOD_ACOUSTIC_PROFILES.dry.piper.noiseW,
      volume: 0.9,
    },
  },
  roast: {
    piper_voice: MOOD_ACOUSTIC_PROFILES.roast.piper.voice,
    kokoro_voice: MOOD_ACOUSTIC_PROFILES.roast.kokoroVoice,
    character: 'Confident affectionate authority',
    default_beat: 'snap',
    prosody: {
      length_scale: MOOD_ACOUSTIC_PROFILES.roast.piper.lengthScale,
      noise_scale: MOOD_ACOUSTIC_PROFILES.roast.piper.noiseScale,
      noise_w_scale: MOOD_ACOUSTIC_PROFILES.roast.piper.noiseW,
      volume: 1.0,
    },
  },
  chaotic: {
    piper_voice: MOOD_ACOUSTIC_PROFILES.chaotic.piper.voice,
    kokoro_voice: MOOD_ACOUSTIC_PROFILES.chaotic.kokoroVoice,
    character: 'News anchor reporting controlled derailment as settled fact',
    default_beat: 'escalating',
    prosody: {
      length_scale: MOOD_ACOUSTIC_PROFILES.chaotic.piper.lengthScale,
      noise_scale: MOOD_ACOUSTIC_PROFILES.chaotic.piper.noiseScale,
      noise_w_scale: MOOD_ACOUSTIC_PROFILES.chaotic.piper.noiseW,
      volume: 1.1,
    },
  },
  cheeky: {
    piper_voice: MOOD_ACOUSTIC_PROFILES.cheeky.piper.voice,
    kokoro_voice: MOOD_ACOUSTIC_PROFILES.cheeky.kokoroVoice,
    character: 'Warm, conspiratorial, playful wink',
    default_beat: 'conspiratorial',
    prosody: {
      length_scale: MOOD_ACOUSTIC_PROFILES.cheeky.piper.lengthScale,
      noise_scale: MOOD_ACOUSTIC_PROFILES.cheeky.piper.noiseScale,
      noise_w_scale: MOOD_ACOUSTIC_PROFILES.cheeky.piper.noiseW,
      volume: 0.95,
    },
  },
  cynic: {
    piper_voice: MOOD_ACOUSTIC_PROFILES.cynic.piper.voice,
    kokoro_voice: MOOD_ACOUSTIC_PROFILES.cynic.kokoroVoice,
    character: 'Cold, unhurried, zero-surprise foreknowledge',
    default_beat: 'slow-burn',
    prosody: {
      length_scale: MOOD_ACOUSTIC_PROFILES.cynic.piper.lengthScale,
      noise_scale: MOOD_ACOUSTIC_PROFILES.cynic.piper.noiseScale,
      noise_w_scale: MOOD_ACOUSTIC_PROFILES.cynic.piper.noiseW,
      volume: 0.85,
    },
  },
  zoomer: {
    piper_voice: MOOD_ACOUSTIC_PROFILES.zoomer.piper.voice,
    kokoro_voice: MOOD_ACOUSTIC_PROFILES.zoomer.kokoroVoice,
    character: 'Fast, self-aware streamer velocity with one vocal spike',
    default_beat: 'snap',
    prosody: {
      length_scale: MOOD_ACOUSTIC_PROFILES.zoomer.piper.lengthScale,
      noise_scale: MOOD_ACOUSTIC_PROFILES.zoomer.piper.noiseScale,
      noise_w_scale: MOOD_ACOUSTIC_PROFILES.zoomer.piper.noiseW,
      volume: 1.15,
    },
  },
});

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function clampSlider(v: number | undefined): number {
  if (v === undefined || !Number.isFinite(v)) return 1.0;
  return clamp(v, 0.25, 2.0);
}

export function normalizeDeliveryBeat(raw: string | undefined, mood: MoodStyle): DeliveryBeat {
  if (raw && (DELIVERY_BEATS as readonly string[]).includes(raw)) {
    return raw as DeliveryBeat;
  }
  return inferDeliveryBeat(mood, '');
}

/**
 * Infer an utterance-specific delivery beat from the text and the character's 5-layer Delivery
 * profile when the model did not explicitly name one.
 */
export function inferDeliveryBeat(mood: MoodStyle, text: string): DeliveryBeat {
  const trimmed = text.trim();
  if (trimmed.length === 0) return MOOD_VOICE_PRESETS[mood].default_beat;

  const words = trimmed.split(/\s+/);
  const hasCapsSpike = /\b[A-Z]{4,}(?:\s+[A-Z]{3,}){1,}\b/.test(trimmed);
  const hasPivot =
    /[.!?]\s+(?:Reportedly|Sources confirm|Update|Witnesses say|Upon inspection|Further analysis|Apparently|Allegedly)\b/i.test(
      trimmed,
    );
  const endsAbruptly = words.length <= 9 && !/[?!]/.test(trimmed);

  if (mood === 'chaotic' && hasPivot) return 'escalating';
  if (mood === 'zoomer' && hasCapsSpike) return 'snap';
  if ((mood === 'dry' || mood === 'cynic') && endsAbruptly) return 'withheld';
  if (mood === 'cheeky') return 'conspiratorial';

  const profile = getCharacterProfile(mood);
  const tellPos = profile.layers.delivery.the_tell?.position ?? 0;
  if (tellPos >= 0.35 && /[;—–]/.test(trimmed)) return 'the-tell';

  return MOOD_VOICE_PRESETS[mood].default_beat;
}

/**
 * Insert a subtle TTS comic beat pause around the ~60-72% turn point when the delivery beat calls
 * for a held pause ('withheld' | 'the-tell' | 'slow-burn') and no pause marker sits there yet.
 * Never mutates the tool's primary display text — returned strictly as `voice.spoken_text`.
 */
export function shapeSpokenText(text: string, beat: DeliveryBeat): string {
  const clean = text.trim();
  if (clean.length === 0) return clean;
  if (beat !== 'withheld' && beat !== 'the-tell' && beat !== 'slow-burn') {
    return clean;
  }
  if (/\.\.\.|…|\s—\s/.test(clean)) return clean;

  const minIdx = Math.floor(clean.length * 0.42);
  const maxIdx = Math.floor(clean.length * 0.82);
  let bestPunct = -1;
  for (let i = minIdx; i <= maxIdx && i < clean.length; i++) {
    const ch = clean[i];
    if ((ch === ',' || ch === ';') && clean[i + 1] === ' ') {
      bestPunct = i;
    }
  }
  if (bestPunct !== -1) {
    const marker = beat === 'the-tell' ? ' —' : '...';
    return `${clean.slice(0, bestPunct)}${marker}${clean.slice(bestPunct + 1)}`;
  }
  return clean;
}

function buildActingCue(mood: MoodStyle, beat: DeliveryBeat, overrides?: VoiceOverrides): string {
  const profile = getCharacterProfile(mood);
  const affect = profile.layers.delivery.affect?.position ?? 0.5;
  const beatNotes: Record<DeliveryBeat, string> = {
    deadpan: 'Flat, unhurried deadpan; strip all pitch signal that a joke is underway.',
    'slow-burn': 'Measured pre-target drag; let settled foreknowledge carry the weight.',
    snap: 'Crisp, authoritative timing; hit the key noun cleanly and cut off.',
    'the-tell':
      'Hold composure through the setup, then let one quiet crack of real feeling leak at the turn.',
    conspiratorial: 'Warm side-of-the-mouth aside; audible wink without rushing the payoff.',
    escalating: 'Straight-faced news-anchor conviction; hold steady affect as the claim derails.',
    withheld: 'Underplay and stop cold; hold a 150ms beat before the final words and drop flat.',
  };

  const parts = [beatNotes[beat]];
  if (affect >= 0.75) {
    parts.push('Keep F0 compressed (deadpan restraint).');
  }
  if (overrides) {
    const tweaks: string[] = [];
    if (overrides.energy !== undefined && Math.abs(overrides.energy - 1) >= 0.1) {
      tweaks.push(overrides.energy > 1 ? 'higher energy' : 'languid energy');
    }
    if (overrides.sarcasm !== undefined && Math.abs(overrides.sarcasm - 1) >= 0.1) {
      tweaks.push(overrides.sarcasm > 1 ? 'heavier sarcastic drag' : 'lighter irony');
    }
    if (overrides.chaos !== undefined && Math.abs(overrides.chaos - 1) >= 0.1) {
      tweaks.push(overrides.chaos > 1 ? 'looser rhythm variance' : 'tighter rhythm');
    }
    if (tweaks.length > 0) parts.push(`Sliders: ${tweaks.join(', ')}.`);
  }
  return parts.join(' ');
}

/**
 * Compute utterance-adaptive Piper ONNX VITS + reciprocal Kokoro prosody, TTS script, and acting cue.
 */
export function directVoice(opts: {
  mood: MoodStyle;
  text: string;
  beat?: DeliveryBeat;
  overrides?: VoiceOverrides;
}): VoiceDirection {
  const preset = MOOD_VOICE_PRESETS[opts.mood];
  const acoustic = MOOD_ACOUSTIC_PROFILES[opts.mood];
  const profile = getCharacterProfile(opts.mood);
  const beat = opts.beat ?? inferDeliveryBeat(opts.mood, opts.text);

  let { length_scale, noise_scale, noise_w_scale, volume } = preset.prosody;

  // 1. Utterance-relative beat adjustments (CapTalk speaker-relative deviation model).
  // Kept zero when text is empty so baseline mood presets align 1:1 with MOOD_ACOUSTIC_PROFILES.
  if (opts.text.trim().length > 0) {
    switch (beat) {
      case 'deadpan':
        length_scale += 0.03;
        noise_scale -= 0.03;
        break;
      case 'slow-burn':
        length_scale += 0.06;
        noise_scale -= 0.03;
        volume += 0.03;
        break;
      case 'withheld':
        length_scale += 0.05;
        noise_scale -= 0.04;
        noise_w_scale -= 0.03;
        break;
      case 'the-tell':
        noise_w_scale += 0.05;
        noise_scale += 0.02;
        break;
      case 'snap':
        length_scale -= 0.02;
        volume += 0.03;
        break;
      case 'conspiratorial':
        noise_w_scale += 0.02;
        volume -= 0.02;
        break;
      case 'escalating':
        length_scale -= 0.02;
        volume += 0.03;
        break;
    }
  }

  // 2. Semantic-prosodic trade-off (Li et al. 2024 arXiv:2408.14892)
  const suppressedAffect = (profile.layers.delivery.affect?.position ?? 0.5) >= 0.7;
  const hasOvertLexicalMarker =
    /^(Verdict|Diagnosis|Of course|Predictably|Oh honey|Bless)\b/i.test(opts.text.trim()) ||
    /\b[A-Z]{4,}\s+[A-Z]{4,}\b/.test(opts.text);
  if (suppressedAffect && !hasOvertLexicalMarker && opts.text.trim().length > 0) {
    if (opts.mood === 'dry' || opts.mood === 'cynic') {
      length_scale += 0.03;
    }
    noise_scale -= 0.03;
    volume += 0.03;
  }

  // 3. Semantic Voice Personality Sliders (energy, sarcasm, chaos).
  if (opts.overrides) {
    const energy = clampSlider(opts.overrides.energy);
    const sarcasm = clampSlider(opts.overrides.sarcasm);
    const chaos = clampSlider(opts.overrides.chaos);

    length_scale = length_scale / Math.pow(energy, 0.35);
    volume = volume * (1 + (energy - 1) * 0.2);

    // Sarcasm: slower syllable rate + firmer presence + F0/rhythm compression on deadpan voices
    const sarcasmDelta = sarcasm - 1;
    length_scale += sarcasmDelta * 0.12;
    volume += sarcasmDelta * 0.06;
    if (suppressedAffect) {
      noise_scale -= sarcasmDelta * 0.06;
      noise_w_scale -= sarcasmDelta * 0.05;
    } else {
      noise_scale += sarcasmDelta * 0.04;
    }

    // Chaos: rhythm duration variance (noise_w_scale) + controlled pitch variance (noise_scale)
    const chaosDelta = chaos - 1;
    noise_w_scale += chaosDelta * 0.18;
    noise_scale += chaosDelta * 0.08;
  }

  // 4. Empirical VITS consonant-clarity clamps via @mcptoolshop/voice-soundboard-core
  // (noise_scale in [0.35, 0.78], noise_w_scale in [0.40, 0.90]).
  const piperClamped = clampPiperScales({
    voice: preset.piper_voice,
    lengthScale: round3(clamp(length_scale, 0.7, 1.55)),
    noiseScale: noise_scale,
    noiseW: noise_w_scale,
    sentenceSilenceSec: acoustic.piper.sentenceSilenceSec,
  });

  const clampedProsody: PiperProsody = {
    length_scale: round3(clamp(piperClamped.lengthScale, 0.7, 1.55)),
    noise_scale: round3(
      clamp(piperClamped.noiseScale, PIPER_SCALE_LIMITS.minNoiseScale, PIPER_SCALE_LIMITS.maxNoiseScale),
    ),
    noise_w_scale: round3(
      clamp(piperClamped.noiseW, PIPER_SCALE_LIMITS.minNoiseW, PIPER_SCALE_LIMITS.maxNoiseW),
    ),
    volume: round3(clamp(volume, 0.5, 1.35)),
  };

  return {
    piper_voice: preset.piper_voice,
    kokoro_voice: preset.kokoro_voice,
    kokoro_speed: kokoroSpeedFromLengthScale(clampedProsody.length_scale),
    character: preset.character,
    delivery_beat: beat,
    prosody: clampedProsody,
    acting_cue: buildActingCue(opts.mood, beat, opts.overrides),
    spoken_text: shapeSpokenText(opts.text, beat),
  };
}

/**
 * Build both backward-compatible `VoiceDirection` (`voice`) AND validated cross-engine
 * `ComedicVoiceDirective` v2 (`voice_directive`) for direct `mcp-voice-soundboard` consumption.
 */
export function buildVoiceDirective(opts: {
  mood: MoodStyle;
  text: string;
  technique?: string;
  beat?: DeliveryBeat;
  overrides?: VoiceOverrides;
  subtext?: string;
  language?: string;
}): { voice: VoiceDirection; voice_directive: ComedicVoiceDirective } {
  const voice = directVoice({
    mood: opts.mood,
    text: opts.text,
    beat: opts.beat,
    overrides: opts.overrides,
  });

  const acoustic = MOOD_ACOUSTIC_PROFILES[opts.mood];
  const rateMultiplier = kokoroSpeedFromLengthScale(voice.prosody.length_scale);
  const baselineRatio = rateMultiplier / Math.max(0.5, acoustic.baseSpeed);
  const punchlineRateMultiplier = round3(clamp(acoustic.punchlineSpeed * baselineRatio, 0.5, 2.0));

  const effectiveText = opts.text.trim().length > 0 ? opts.text : MOOD_DESCRIPTIONS[opts.mood];
  const ssml = compileComedicSsmlLite({
    mood: opts.mood,
    text: effectiveText,
    technique: opts.technique,
    beat: voice.delivery_beat,
    setupRateRatio: (acoustic.setupSpeed * baselineRatio) / Math.max(0.5, rateMultiplier),
    punchlineRateRatio: punchlineRateMultiplier / Math.max(0.5, rateMultiplier),
  });

  const sliders = opts.overrides
    ? {
        ...(opts.overrides.energy !== undefined
          ? { energy: round3(clamp(opts.overrides.energy, 0.5, 1.5)) }
          : {}),
        ...(opts.overrides.sarcasm !== undefined
          ? { sarcasm: round3(clamp(opts.overrides.sarcasm, 0.5, 1.5)) }
          : {}),
        ...(opts.overrides.chaos !== undefined
          ? { chaos: round3(clamp(opts.overrides.chaos, 0.5, 1.5)) }
          : {}),
      }
    : undefined;

  const baseEnvelope: ProsodyEnvelope = {
    rateMultiplier,
    punchlineRateMultiplier,
    pitchShiftSemitones: acoustic.pitchShiftSemitones,
    contourVariance: acoustic.contourVariance,
    prePunchBeatMs: ssml.prePunchBeatMs,
    ...(sliders && Object.keys(sliders).length > 0 ? { sliders } : {}),
    engineHints: {
      piper: {
        voice: voice.piper_voice,
        lengthScale: voice.prosody.length_scale,
        noiseScale: voice.prosody.noise_scale,
        noiseW: voice.prosody.noise_w_scale,
        sentenceSilenceSec: acoustic.piper.sentenceSilenceSec,
      },
      kokoro: {
        voice: voice.kokoro_voice ?? acoustic.kokoroVoice,
        speed: rateMultiplier,
      },
      chatterbox: acoustic.chatterbox,
    },
  };

  const adaptedProsody = adaptProsodyForLanguage(baseEnvelope, opts.language ?? 'en');
  const trimmedSubtext = opts.subtext?.trim();

  const directive = validateComedicVoiceDirective({
    schemaVersion: COMEDIC_VOICE_DIRECTIVE_SCHEMA,
    mood: opts.mood,
    plainText: ssml.plainText,
    ssmlLiteText: ssml.ssmlLiteText,
    ...(trimmedSubtext ? { subtext: trimmedSubtext } : {}),
    actingCue: voice.acting_cue,
    deliveryBeat: voice.delivery_beat,
    sfx: ssml.recommendSfx,
    prosody: adaptedProsody,
  });

  return { voice, voice_directive: directive };
}
