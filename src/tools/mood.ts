/**
 * mood.set and mood.get tool implementations, extended with showrunner stage direction,
 * character autonomy tier, and utterance-adaptive voice baseline.
 */

import { getSession } from '../session.js';
import {
  AUTONOMY_MODES,
  MOOD_DESCRIPTIONS,
  MOOD_STYLES,
  type AutonomyMode,
  type MoodGetResult,
  type MoodSetResult,
  type MoodStyle,
  type VoiceOverrides,
} from '../types.js';
import { getMoodVoiceNotes } from '../prompts/loader.js';
import { allowedTechniquesForMood } from './techniques.js';
import { hasHarshLeak, hasLanguageLeak } from '../validators.js';
import { rapportStageForTurn, resolveAutonomyMode } from '../character/director.js';
import { buildVoiceDirective } from '../character/voice-director.js';
import { getModel, getProvider } from '../providers/config.js';

export interface MoodSetOptions {
  /** Optional showrunner stage direction ("" clears any active direction). */
  direction?: string;
  /** Optional character autonomy tier ('auto' | 'skeleton' | 'guided' | 'autonomous'). */
  autonomy?: AutonomyMode;
  /** Optional session-level voice sliders (energy / sarcasm / chaos). */
  voice_overrides?: VoiceOverrides;
}

type MoodSetResultWithTransition = MoodSetResult & {
  previous_mood: MoodStyle;
  changed: boolean;
};

export function moodSet(style: string, options?: MoodSetOptions): MoodSetResultWithTransition {
  if (!MOOD_STYLES.includes(style as MoodStyle)) {
    throw new Error(`Invalid mood "${style}". Valid moods: ${MOOD_STYLES.join(', ')}`);
  }

  if (options?.autonomy !== undefined && !(AUTONOMY_MODES as readonly string[]).includes(options.autonomy)) {
    throw new Error(
      `Invalid autonomy "${String(options.autonomy)}". Valid modes: ${AUTONOMY_MODES.join(', ')}`,
    );
  }

  if (options?.direction !== undefined && options.direction.trim().length > 0) {
    if (hasHarshLeak(options.direction) || hasLanguageLeak(options.direction)) {
      const err = new Error(
        'Refusing stage direction that trips safety or English-script conformance rules.',
      );
      err.name = 'DirtyGagError';
      throw err;
    }
  }

  const mood = style as MoodStyle;
  const session = getSession();
  const previous_mood = session.mood;
  session.setMood(mood);

  if (options?.direction !== undefined) {
    session.setCharacterDirection(options.direction);
  }
  if (options?.autonomy !== undefined) {
    session.setAutonomyMode(options.autonomy);
  }
  if (options?.voice_overrides !== undefined) {
    session.setVoiceOverrides(options.voice_overrides);
  }

  const { voice, voice_directive } = buildVoiceDirective({
    mood,
    text: '',
    overrides: session.voice_overrides,
  });

  return {
    mood,
    description: MOOD_DESCRIPTIONS[mood],
    voice_notes: getMoodVoiceNotes(mood),
    previous_mood,
    changed: previous_mood !== mood,
    ...(session.character_direction ? { character_direction: session.character_direction } : {}),
    autonomy_mode: session.autonomy_mode,
    voice,
    voice_directive,
  };
}

export function moodGet(): MoodGetResult {
  const session = getSession();
  const resolved_autonomy = resolveAutonomyMode({
    sessionMode: session.autonomy_mode,
    provider: getProvider(),
    model: getModel(),
  });
  const { voice, voice_directive } = buildVoiceDirective({
    mood: session.mood,
    text: '',
    overrides: session.voice_overrides,
  });
  return {
    mood: session.mood,
    description: MOOD_DESCRIPTIONS[session.mood],
    session_gag_count: session.running_gags.length,
    allowed_techniques: allowedTechniquesForMood(session.mood),
    ...(session.character_direction ? { character_direction: session.character_direction } : {}),
    autonomy_mode: session.autonomy_mode,
    resolved_autonomy,
    rapport_stage: rapportStageForTurn(session.turn_counter).label,
    voice,
    voice_directive,
  };
}
