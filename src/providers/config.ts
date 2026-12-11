/**
 * Pure provider & model configuration resolvers (env-only, side-effect-free).
 * Kept separate from the Ollama HTTP client module so tool handlers work seamlessly even when a
 * test partially mocks `../ollama.js` without `importOriginal`.
 */

import { PROVIDER_KINDS, type ProviderKind } from '../types.js';
import { DEFAULT_NEON_MODEL } from './neon.js';
import { DEFAULT_COLAB_MODEL } from './colab.js';

export const DEFAULT_OLLAMA_MODEL = 'qwen2.5:7b';

function isDebugEnv(): boolean {
  return process.env.SENSOR_HUMOR_DEBUG === 'true';
}

/**
 * Resolve the active inference provider:
 *   - `SENSOR_HUMOR_PROVIDER`: 'ollama' | 'neon' (aliases: 'gemini' | 'google') | 'colab'
 *   - Auto-selects 'neon' when `SENSOR_HUMOR_PROVIDER` is unset and `SENSOR_HUMOR_MODEL`
 *     explicitly names a Google Gemini API model (`gemini-*`).
 *   - Defaults to 'ollama' (never hijacked merely by an ambient GOOGLE_API_KEY in the shell).
 */
export function getProvider(): ProviderKind {
  const raw = process.env.SENSOR_HUMOR_PROVIDER?.trim().toLowerCase();
  if (raw) {
    if (raw === 'gemini' || raw === 'google') return 'neon';
    if ((PROVIDER_KINDS as readonly string[]).includes(raw)) return raw as ProviderKind;
    if (isDebugEnv()) {
      console.error(`[sensor-humor] Invalid SENSOR_HUMOR_PROVIDER="${raw}"; falling back to "ollama"`);
    }
    return 'ollama';
  }
  const modelEnv = process.env.SENSOR_HUMOR_MODEL?.trim();
  if (modelEnv && /^gemini-/i.test(modelEnv)) {
    return 'neon';
  }
  return 'ollama';
}

export function getModel(): string {
  const provider = getProvider();
  const defaultForProvider =
    provider === 'neon'
      ? DEFAULT_NEON_MODEL
      : provider === 'colab'
        ? DEFAULT_COLAB_MODEL
        : DEFAULT_OLLAMA_MODEL;
  const env = process.env.SENSOR_HUMOR_MODEL;
  if (env === undefined) return defaultForProvider;
  const trimmed = env.trim();
  if (trimmed === '') {
    if (isDebugEnv()) {
      console.error(
        `[sensor-humor] SENSOR_HUMOR_MODEL is empty/whitespace; using default "${defaultForProvider}"`,
      );
    }
    return defaultForProvider;
  }
  return trimmed;
}
