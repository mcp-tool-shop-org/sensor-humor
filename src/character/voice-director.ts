/**
 * Utterance-adaptive Voice & Acting Director for Piper ONNX (mcp-voice-soundboard) and neural TTS.
 *
 * Research grounding:
 * - Li, Nayak & Coler 2026 (arXiv:2606.09717): slow-flat-loud prosody drives perceived sarcasm
 *   in neural TTS (beta=0.29 loudness, p<.05; slow-flat-loud vs fast-dynamic-soft beta=-0.49, p<.01),
 *   while extreme prosodic exaggeration degrades naturalness (p<.001) -> clamp deviations strictly.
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
  DELIVERY_BEATS,
  type DeliveryBeat,
  type MoodStyle,
  type PiperProsody,
  type VoiceDirection,
  type VoiceOverrides,
} from '../types.js';
import { getCharacterProfile } from './registry.js';

interface VoicePreset {
  piper_voice: string;
  character: string;
  default_beat: DeliveryBeat;
  prosody: PiperProsody;
}

export const MOOD_VOICE_PRESETS: Readonly<Record<MoodStyle, VoicePreset>> = Object.freeze({
  dry: {
    piper_voice: 'en_GB-alan-medium',
    character: 'Flat, weary, metronomic deadpan',
    default_beat: 'deadpan',
    prosody: { length_scale: 1.15, noise_scale: 0.3, noise_w_scale: 0.3, volume: 0.9 },
  },
  roast: {
    piper_voice: 'en_US-ryan-high',
    character: 'Confident affectionate authority',
    default_beat: 'snap',
    prosody: { length_scale: 0.95, noise_scale: 0.667, noise_w_scale: 0.8, volume: 1.0 },
  },
  chaotic: {
    piper_voice: 'en_US-lessac-high',
    character: 'News anchor reporting controlled derailment as settled fact',
    default_beat: 'escalating',
    prosody: { length_scale: 0.88, noise_scale: 0.8, noise_w_scale: 0.9, volume: 1.1 },
  },
  cheeky: {
    piper_voice: 'en_GB-cori-high',
    character: 'Warm, conspiratorial, playful wink',
    default_beat: 'conspiratorial',
    prosody: { length_scale: 1.05, noise_scale: 0.5, noise_w_scale: 0.6, volume: 0.95 },
  },
  cynic: {
    piper_voice: 'en_GB-alan-medium',
    character: 'Cold, unhurried, zero-surprise foreknowledge',
    default_beat: 'slow-burn',
    prosody: { length_scale: 1.25, noise_scale: 0.2, noise_w_scale: 0.2, volume: 0.85 },
  },
  zoomer: {
    piper_voice: 'en_US-lessac-high',
    character: 'Fast, self-aware streamer velocity with one vocal spike',
    default_beat: 'snap',
    prosody: { length_scale: 0.9, noise_scale: 0.85, noise_w_scale: 0.9, volume: 1.15 },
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
  const hasPivot = /[.!?]\s+(?:Reportedly|Sources confirm|Update|Witnesses say|Upon inspection|Further analysis|Apparently|Allegedly)\b/i.test(trimmed);
  const endsAbruptly = words.length <= 9 && !/[?!]/.test(trimmed);

  if (mood === 'chaotic' && hasPivot) return 'escalating';
  if (mood === 'zoomer' && hasCapsSpike) return 'snap';
  if ((mood === 'dry' || mood === 'cynic') && endsAbruptly) return 'withheld';
  if (mood === 'cheeky') return 'conspiratorial';

  const profile = getCharacterProfile(mood);
  const tellPos = profile.layers.delivery.the_tell?.position ?? 0;
  // When a character has a meaningful tell dial (dry 0.35, roast 0.55) and a multi-clause line
  // lands a late turn after a semicolon/dash/colon, play the late-utterance breach ("the tell").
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
  // Already carries an explicit rhythmic break near the back half.
  if (/\.\.\.|…|\s—\s/.test(clean)) return clean;

  // Prefer converting the last comma/colon/semicolon in the 45%-80% window into a held beat.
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
    'the-tell': 'Hold composure through the setup, then let one quiet crack of real feeling leak at the turn.',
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
 * Compute utterance-adaptive Piper ONNX VITS prosody + TTS script + acting cue.
 */
export function directVoice(opts: {
  mood: MoodStyle;
  text: string;
  beat?: DeliveryBeat;
  overrides?: VoiceOverrides;
}): VoiceDirection {
  const preset = MOOD_VOICE_PRESETS[opts.mood];
  const profile = getCharacterProfile(opts.mood);
  const beat = opts.beat ?? inferDeliveryBeat(opts.mood, opts.text);

  let { length_scale, noise_scale, noise_w_scale, volume } = preset.prosody;

  // 1. Utterance-relative beat adjustments (CapTalk speaker-relative deviation model).
  switch (beat) {
    case 'deadpan':
      length_scale += 0.04;
      noise_scale -= 0.04;
      break;
    case 'slow-burn':
      length_scale += 0.08;
      noise_scale -= 0.03;
      volume += 0.03; // Li et al. 2026: slow + flat + firm volume maximizes sarcastic clarity
      break;
    case 'withheld':
      length_scale += 0.06;
      noise_scale -= 0.05;
      noise_w_scale -= 0.04;
      break;
    case 'the-tell':
      // Singh et al. 2026 (ProSarc): temporal rhythm incongruity breaks the flat baseline
      noise_w_scale += 0.08;
      noise_scale += 0.03;
      break;
    case 'snap':
      length_scale -= 0.04;
      volume += 0.03;
      break;
    case 'conspiratorial':
      noise_w_scale += 0.04;
      volume -= 0.02;
      break;
    case 'escalating':
      // Keep pitch controlled (news-anchor seriousness) while tightening pace slightly
      length_scale -= 0.02;
      volume += 0.03;
      break;
  }

  // 2. Semantic-prosodic trade-off (Li et al. 2024 arXiv:2408.14892):
  // Literal-looking short lines (no caps shout, no colon verdict) in ironic/suppressed voices
  // rely on slower duration + F0 compression + firm amplitude to read as deliberate dry irony.
  const suppressedAffect = (profile.layers.delivery.affect?.position ?? 0.5) >= 0.7;
  const hasOvertLexicalMarker = /^(Verdict|Diagnosis|Of course|Predictably|Oh honey|Bless)\b/i.test(opts.text.trim()) ||
    /\b[A-Z]{4,}\s+[A-Z]{4,}\b/.test(opts.text);
  if (suppressedAffect && !hasOvertLexicalMarker && opts.text.trim().length > 0) {
    length_scale += 0.04;
    noise_scale -= 0.03;
    volume += 0.03;
  }

  // 3. Semantic Voice Personality Sliders (ROADMAP v2.0 P4: energy, sarcasm, chaos).
  if (opts.overrides) {
    const energy = clampSlider(opts.overrides.energy);
    const sarcasm = clampSlider(opts.overrides.sarcasm);
    const chaos = clampSlider(opts.overrides.chaos);

    // Energy -> inverse length_scale (faster when >1) + volume
    length_scale = length_scale / Math.pow(energy, 0.35);
    volume = volume * (1 + (energy - 1) * 0.2);

    // Sarcasm -> empirically grounded (Li et al. 2026): slower syllable rate + firmer presence +
    // controlled F0 compression on deadpan voices (or pointed edge on expressive voices).
    const sarcasmDelta = sarcasm - 1;
    length_scale += sarcasmDelta * 0.12;
    volume += sarcasmDelta * 0.06;
    noise_scale += suppressedAffect ? -sarcasmDelta * 0.06 : sarcasmDelta * 0.08;

    // Chaos -> rhythm duration variance (noise_w_scale) + controlled pitch variance (noise_scale)
    const chaosDelta = chaos - 1;
    noise_w_scale += chaosDelta * 0.18;
    noise_scale += chaosDelta * 0.1;
  }

  // 4. Naturalness safety bounds (Li et al. 2026 p<.001 cliff; Wang et al. 2023 -0.86 CMOS guard).
  const clampedProsody: PiperProsody = {
    length_scale: round3(clamp(length_scale, 0.7, 1.55)),
    noise_scale: round3(clamp(noise_scale, 0.15, 0.95)),
    noise_w_scale: round3(clamp(noise_w_scale, 0.15, 0.98)),
    volume: round3(clamp(volume, 0.5, 1.35)),
  };

  return {
    piper_voice: preset.piper_voice,
    character: preset.character,
    delivery_beat: beat,
    prosody: clampedProsody,
    acting_cue: buildActingCue(opts.mood, beat, opts.overrides),
    spoken_text: shapeSpokenText(opts.text, beat),
  };
}
