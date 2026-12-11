/**
 * Google Gemini Interactions API provider ("Neon" sidekick — default model `gemini-4-neon`).
 *
 * Uses native Node 22+ `fetch` + `AbortController` against Google's GA Interactions API
 * (`POST https://generativelanguage.googleapis.com/v1beta/interactions`) so zero extra runtime
 * npm dependencies are added.
 *
 * Verified Gemini 4 contract notes:
 * - Auth header: `x-goog-api-key` from `GEMINI_API_KEY` or `GOOGLE_API_KEY` (never logged/echoed).
 * - Privacy: `store: false` by default (opts out of 1-55d server-side interaction storage unless
 *   `SENSOR_HUMOR_GEMINI_STORE=true` is explicitly opted in).
 * - Sampling/thinking: Gemini 4 models ignore deprecated `temperature`/`top_p`/`top_k` and include
 *   thought tokens inside `max_output_tokens`; we omit sampling kwargs, default `thinking_level` to
 *   `"low"` (`SENSOR_HUMOR_THINKING_LEVEL`), and keep `max_output_tokens: 1024` so responses never
 *   truncate mid-thought (`status: "incomplete"`).
 * - TLS guard: refuses cleartext `http://` on non-loopback `SENSOR_HUMOR_GEMINI_BASE_URL` unless
 *   `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` is explicitly set.
 */

import type { DegradedReason } from '../types.js';

export const DEFAULT_NEON_MODEL = 'gemini-4-neon';
export const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com';
export const GEMINI_API_REVISION = '2026-05-20';
export const THINKING_LEVELS = ['low', 'medium', 'high', 'xhigh'] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];
export const DEFAULT_THINKING_LEVEL: ThinkingLevel = 'low';
const NEON_MAX_OUTPUT_TOKENS = 1024;

export class NeonBackendError extends Error {
  readonly reason: DegradedReason;
  readonly statusCode?: number;

  constructor(message: string, reason: DegradedReason, statusCode?: number) {
    super(message);
    this.name = 'NeonBackendError';
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  return key && key.length > 0 ? key : undefined;
}

export function hasGeminiApiKey(): boolean {
  return getGeminiApiKey() !== undefined;
}

function isLoopback(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '::1' || h === '0:0:0:0:0:0:0:1' || /^127(?:\.\d{1,3}){3}$/.test(h);
}

export function getGeminiBaseUrl(): string {
  const raw = process.env.SENSOR_HUMOR_GEMINI_BASE_URL?.trim();
  if (!raw) return DEFAULT_GEMINI_BASE_URL;
  try {
    const parsed = new URL(raw);
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return DEFAULT_GEMINI_BASE_URL;
  }
}

export function isInsecureNeonConfig(baseUrl = getGeminiBaseUrl(), hasKey = hasGeminiApiKey()): boolean {
  if (!hasKey || process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP === 'true') return false;
  try {
    const parsed = new URL(baseUrl);
    return parsed.protocol === 'http:' && !isLoopback(parsed.hostname);
  } catch {
    return true;
  }
}

export function getThinkingLevel(): ThinkingLevel {
  const raw = process.env.SENSOR_HUMOR_THINKING_LEVEL?.trim().toLowerCase();
  if (raw && (THINKING_LEVELS as readonly string[]).includes(raw)) {
    return raw as ThinkingLevel;
  }
  return DEFAULT_THINKING_LEVEL;
}

export function getGeminiStore(): boolean {
  return process.env.SENSOR_HUMOR_GEMINI_STORE === 'true';
}

function classifyHttpStatus(status: number, bodyText: string): DegradedReason {
  if (status === 401 || status === 403) return 'auth';
  if (status === 404 || /not found|unknown model/i.test(bodyText)) return 'model-not-found';
  if (status === 429) return 'rate-limit';
  if (status >= 500) return 'server';
  return 'http';
}

interface InteractionContentBlock {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentBlock[];
}

interface InteractionResponse {
  id?: string;
  status?: string;
  output_text?: string;
  steps?: InteractionStep[];
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    total_tokens?: number;
  };
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
}

/**
 * Extract the model's JSON text payload from a Gemini Interactions API response (or legacy
 * generateContent shape if routed through a compatibility proxy).
 */
export function extractNeonOutputText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    throw new SyntaxError('Empty or non-object Gemini response');
  }
  const resp = payload as InteractionResponse;
  if (resp.status === 'incomplete' || resp.status === 'failed' || resp.status === 'cancelled') {
    throw new NeonBackendError(`Gemini interaction ended with status "${resp.status}"`, 'validation');
  }

  if (Array.isArray(resp.steps)) {
    for (let i = resp.steps.length - 1; i >= 0; i--) {
      const step = resp.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const texts = step.content
          .filter((b) => b?.type === 'text' && typeof b.text === 'string')
          .map((b) => b.text as string);
        if (texts.length > 0) return texts.join('');
      }
    }
  }

  if (typeof resp.output_text === 'string' && resp.output_text.trim().length > 0) {
    return resp.output_text;
  }

  const parts = resp.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const texts = parts
      .filter((p) => !p?.thought && typeof p?.text === 'string')
      .map((p) => p.text as string);
    if (texts.length > 0) return texts.join('');
  }

  throw new SyntaxError('No model_output text block found in Gemini response');
}

export async function probeNeon(
  model: string,
  timeoutMs = 3000,
): Promise<{ reachable: boolean; model_available: boolean; model: string; reason?: DegradedReason }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return { reachable: false, model_available: false, model, reason: 'auth' };
  }
  const baseUrl = getGeminiBaseUrl();
  if (isInsecureNeonConfig(baseUrl, true)) {
    return { reachable: false, model_available: false, model, reason: 'auth' };
  }

  const controller = new AbortController();
  const handle = setTimeout(() => controller.abort(), timeoutMs);
  handle.unref?.();
  try {
    const cleanModel = model.replace(/^models\//, '');
    const res = await fetch(`${baseUrl}/v1beta/models/${encodeURIComponent(cleanModel)}`, {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
        'Api-Revision': GEMINI_API_REVISION,
      },
      signal: controller.signal,
    });
    if (res.ok) {
      return { reachable: true, model_available: true, model };
    }
    const body = await res.text().catch(() => '');
    const reason = classifyHttpStatus(res.status, body);
    if (reason === 'model-not-found') {
      return { reachable: true, model_available: false, model, reason };
    }
    return { reachable: false, model_available: false, model, reason };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const reason: DegradedReason = /abort|timeout/i.test(msg) ? 'timeout' : 'connection';
    return { reachable: false, model_available: false, model, reason };
  } finally {
    clearTimeout(handle);
  }
}

export interface NeonChatRequest {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  signal: AbortSignal;
}

export interface NeonChatResponse {
  content: string;
  tokensIn: number;
  tokensOut: number;
  thoughtTokens: number;
}

export async function chatNeon(req: NeonChatRequest): Promise<NeonChatResponse> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new NeonBackendError(
      'GEMINI_API_KEY (or GOOGLE_API_KEY) is not set for the Neon provider.',
      'auth',
    );
  }
  const baseUrl = getGeminiBaseUrl();
  if (isInsecureNeonConfig(baseUrl, true)) {
    throw new NeonBackendError(
      `Refusing to send GEMINI_API_KEY over unencrypted http:// to non-loopback host ${baseUrl}.`,
      'auth',
    );
  }

  const body: Record<string, unknown> = {
    model: req.model.replace(/^models\//, ''),
    system_instruction: req.systemPrompt,
    input: req.userPrompt,
    store: getGeminiStore(),
    generation_config: {
      thinking_level: getThinkingLevel(),
      max_output_tokens: NEON_MAX_OUTPUT_TOKENS,
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: req.jsonSchema,
    },
  };

  const res = await fetch(`${baseUrl}/v1beta/interactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
      'Api-Revision': GEMINI_API_REVISION,
    },
    body: JSON.stringify(body),
    signal: req.signal,
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    const reason = classifyHttpStatus(res.status, errBody);
    throw new NeonBackendError(
      `Gemini Interactions API HTTP ${res.status}: ${errBody.slice(0, 200)}`,
      reason,
      res.status,
    );
  }

  const payload = (await res.json()) as InteractionResponse;
  const content = extractNeonOutputText(payload);

  return {
    content,
    tokensIn: payload.usage?.total_input_tokens ?? 0,
    tokensOut: payload.usage?.total_output_tokens ?? 0,
    thoughtTokens: payload.usage?.total_thought_tokens ?? 0,
  };
}
