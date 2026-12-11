/**
 * Runtime registry binding each MoodStyle to its validated 5-layer Character Voice Profile
 * (src/character/profiles/*.json). Single source of truth: imported directly via ESM JSON
 * attributes (Node 22+) and validated at startup against CharacterVoiceProfileSchema.
 */

import type { MoodStyle } from '../types.js';
import { CharacterVoiceProfileSchema, type CharacterVoiceProfile } from './voice-schema.js';
import dryBritishRaw from './profiles/dry-british.json' with { type: 'json' };
import roastRaw from './profiles/roast.json' with { type: 'json' };
import chaoticRaw from './profiles/chaotic.json' with { type: 'json' };
import cheekyRaw from './profiles/cheeky.json' with { type: 'json' };
import cynicRaw from './profiles/cynic.json' with { type: 'json' };
import zoomerRaw from './profiles/zoomer.json' with { type: 'json' };

const RAW_PROFILES: Record<MoodStyle, unknown> = {
  dry: dryBritishRaw,
  roast: roastRaw,
  chaotic: chaoticRaw,
  cheeky: cheekyRaw,
  cynic: cynicRaw,
  zoomer: zoomerRaw,
};

export const CHARACTER_PROFILES: Readonly<Record<MoodStyle, CharacterVoiceProfile>> = Object.freeze({
  dry: CharacterVoiceProfileSchema.parse(RAW_PROFILES.dry),
  roast: CharacterVoiceProfileSchema.parse(RAW_PROFILES.roast),
  chaotic: CharacterVoiceProfileSchema.parse(RAW_PROFILES.chaotic),
  cheeky: CharacterVoiceProfileSchema.parse(RAW_PROFILES.cheeky),
  cynic: CharacterVoiceProfileSchema.parse(RAW_PROFILES.cynic),
  zoomer: CharacterVoiceProfileSchema.parse(RAW_PROFILES.zoomer),
});

export function getCharacterProfile(mood: MoodStyle): CharacterVoiceProfile {
  return CHARACTER_PROFILES[mood];
}
