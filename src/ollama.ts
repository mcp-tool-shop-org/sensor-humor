/**
 * Ollama client wrapper for sensor-humor.
 * Handles chat completion with JSON schema enforcement,
 * retry logic, and debug logging.
 */

import { createHash } from 'node:crypto';
import { Ollama } from 'ollama';
import type { z } from 'zod';
import { type DegradedReason, type GenerationMetadata, type ProviderKind } from './types.js';
import {
  NeonBackendError,
  chatNeon,
  getThinkingLevel,
  hasGeminiApiKey,
  probeNeon,
} from './providers/neon.js';
import {
  ColabBackendError,
  chatColab,
  getColabGpu,
  getColabSessionName,
  probeColab,
} from './providers/colab.js';
import { getModel, getProvider } from './providers/config.js';

export { hasGeminiApiKey, getThinkingLevel, getModel, getProvider };
const DEFAULT_TEMPERATURE = 0.55;
const DEFAULT_TOP_P = 0.85;
const DEFAULT_TOP_K = 40;
const DEFAULT_MIROSTAT = 2;
const DEFAULT_MIROSTAT_TAU = 5.0;
const MAX_PREDICT = 60;
/** Default retry budget (one retry after the first attempt). Env-overridable via getMaxRetries(). */
const DEFAULT_MAX_RETRIES = 1;
const DEFAULT_TIMEOUT_MS = 30_000;
/** Backoff before retrying a throttled/5xx response — an instant retry just re-hits the limit. */
const RETRY_BACKOFF_MS = 400;

export function getTimeoutMs(): number {
  const env = process.env.SENSOR_HUMOR_TIMEOUT_MS;
  if (env === undefined) return DEFAULT_TIMEOUT_MS;
  const n = Number.parseInt(env, 10);
  if (!Number.isFinite(n) || n <= 0) {
    if (isDebug()) {
      console.error(
        `[sensor-humor] Invalid SENSOR_HUMOR_TIMEOUT_MS="${env}"; falling back to ${DEFAULT_TIMEOUT_MS}ms`,
      );
    }
    return DEFAULT_TIMEOUT_MS;
  }
  return n;
}

/**
 * Resolve the retry budget, env-overridable via SENSOR_HUMOR_MAX_RETRIES (clamped 0..3).
 * Every other generation knob (timeout, temperature) is env-tunable; this one was a hardcoded
 * const. 0 disables retries (single attempt); the ceiling of 3 caps worst-case latency on a
 * flapping backend. Invalid/absent falls back to the default with a debug-gated log.
 */
export function getMaxRetries(): number {
  const env = process.env.SENSOR_HUMOR_MAX_RETRIES;
  if (env === undefined) return DEFAULT_MAX_RETRIES;
  const n = Number.parseInt(env, 10);
  if (!Number.isFinite(n) || n < 0 || n > 3) {
    if (isDebug()) {
      console.error(
        `[sensor-humor] Invalid SENSOR_HUMOR_MAX_RETRIES="${env}" (want 0..3); falling back to ${DEFAULT_MAX_RETRIES}`,
      );
    }
    return DEFAULT_MAX_RETRIES;
  }
  return n;
}

/** Resolve the generation temperature, env-overridable for A/B sweeps (clamped 0.0-2.0). */
export function getTemperature(): number {
  const env = process.env.SENSOR_HUMOR_TEMPERATURE;
  if (env === undefined) return DEFAULT_TEMPERATURE;
  const n = Number.parseFloat(env);
  if (!Number.isFinite(n) || n < 0 || n > 2) {
    if (isDebug()) {
      console.error(
        `[sensor-humor] Invalid SENSOR_HUMOR_TEMPERATURE="${env}"; falling back to ${DEFAULT_TEMPERATURE}`,
      );
    }
    return DEFAULT_TEMPERATURE;
  }
  return n;
}

/**
 * The active sampling settings a generation runs under. `temperature` is env-tunable (getTemperature);
 * top_p/top_k/mirostat/mirostat_tau are fixed constants — the SAME constants the chat() call below
 * uses, so the two cannot drift without editing both. Exported so the opt-in dataset capture
 * (capture.ts) can stamp each row with the exact settings that produced the line (generation
 * provenance / PIN_PER_STEP).
 */
export interface InferenceSettings {
  temperature: number;
  top_p: number;
  top_k: number;
  mirostat: number;
  mirostat_tau: number;
}

export function getInferenceSettings(): InferenceSettings {
  return {
    temperature: getTemperature(),
    top_p: DEFAULT_TOP_P,
    top_k: DEFAULT_TOP_K,
    mirostat: DEFAULT_MIROSTAT,
    mirostat_tau: DEFAULT_MIROSTAT_TAU,
  };
}

function classifyError(err: unknown): DegradedReason {
  if (err instanceof NeonBackendError) return err.reason;
  if (err instanceof ColabBackendError) return err.reason;
  if (err instanceof SyntaxError) return 'json-parse';
  if (err instanceof Error) {
    const msg = err.message;
    // HTTP errors from the ollama client surface as ResponseError with a status_code.
    if (err.name === 'ResponseError') {
      const status = (err as { status_code?: number }).status_code;
      if (status === 401 || status === 403) return 'auth';
      if (status === 429) return 'rate-limit';
      if (typeof status === 'number' && status >= 500) return 'server';
      if (/not found/i.test(msg)) return 'model-not-found';
      return 'http';
    }
    if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET/.test(msg)) return 'connection';
    if (/Ollama timeout after|Colab CLI timeout|timeout|abort/i.test(msg)) return 'timeout';
    if (err.name === 'ZodError' || /ZodError/.test(msg)) return 'validation';
  }
  return 'unknown';
}

const DEFAULT_HOST = 'http://127.0.0.1:11434';

export function getOllamaHost(): string {
  const env = process.env.OLLAMA_HOST;
  if (env === undefined) return DEFAULT_HOST;
  const trimmed = env.trim();
  if (trimmed === '') return DEFAULT_HOST;
  try {
    new URL(trimmed); // validate so a malformed host fails loudly here, not as an opaque connection error
  } catch {
    if (isDebug()) {
      console.error(`[sensor-humor] Invalid OLLAMA_HOST="${env}"; using default "${DEFAULT_HOST}"`);
    }
    return DEFAULT_HOST;
  }
  return trimmed;
}

export function isDebug(): boolean {
  return process.env.SENSOR_HUMOR_DEBUG === 'true';
}

/**
 * Full-trace capture flag (ROADMAP v2.0 "Chain Trace Tool"). Read here directly from the env — the
 * same knob session.fullTraceEnabled() reads — so generateComedy can decide whether to attach the
 * heavy raw_output field without importing from session.ts (avoids coupling; mirrors isDebug()).
 */
export function isFullTrace(): boolean {
  return process.env.SENSOR_HUMOR_FULL_TRACE === 'true';
}

/** True when an Ollama API key is configured (for a remote/cloud OLLAMA_HOST). */
export function hasApiKey(): boolean {
  return Boolean(process.env.OLLAMA_API_KEY && process.env.OLLAMA_API_KEY.trim() !== '');
}

/** True when a parsed URL hostname targets the local machine (loopback). */
export function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '::1' || h === '0:0:0:0:0:0:0:1' || /^127(?:\.\d{1,3}){3}$/.test(h);
}

/** Explicit operator override allowing unencrypted HTTP with OLLAMA_API_KEY on a private tunnel/LAN. */
export function allowInsecureHttp(): boolean {
  return process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP === 'true';
}

/**
 * SEC-01 / F-05 guard: never transmit OLLAMA_API_KEY as a cleartext Bearer token over http://
 * to a non-loopback host unless SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true is explicitly set.
 */
export function isInsecureRemoteKeyConfig(hostUrl = getOllamaHost(), apiKeySet = hasApiKey()): boolean {
  if (!apiKeySet || allowInsecureHttp()) return false;
  try {
    const parsed = new URL(hostUrl);
    return parsed.protocol === 'http:' && !isLoopbackHost(parsed.hostname);
  } catch {
    return true;
  }
}

/**
 * Build the Ollama client config (host + optional cloud auth header), optionally
 * threading a per-call AbortSignal into a custom fetch. The ollama client does NOT
 * forward a signal to the underlying fetch on non-streamed requests, so to make a
 * call genuinely abortable (not merely raced) we wrap fetch and merge the signal
 * into every request init. The key is never logged, persisted, or echoed. (A-BK-002)
 */
function buildClientConfig(signal?: AbortSignal): ConstructorParameters<typeof Ollama>[0] {
  const host = getOllamaHost();
  const apiKey = process.env.OLLAMA_API_KEY?.trim();
  const safeToSendKey = Boolean(apiKey) && !isInsecureRemoteKeyConfig(host, Boolean(apiKey));
  return {
    host,
    ...(safeToSendKey ? { headers: { Authorization: `Bearer ${apiKey}` } } : {}),
    ...(signal
      ? {
          fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
            fetch(input, { ...init, signal })) as typeof fetch,
        }
      : {}),
  };
}

/**
 * A client bound to a single call's AbortController. Every live path builds a fresh client per
 * call so the abort signal can be threaded into the custom fetch (the ollama client does not
 * forward a signal to fetch on non-streamed requests) — there is no shared cached client. (A-BK-002)
 */
function getAbortableClient(signal: AbortSignal): Ollama {
  return new Ollama(buildClientConfig(signal));
}

/** Size of the recent-outcome ring — enough to reflect a current-window fallback rate without
 *  smearing a fresh outage across the whole cumulative history. */
const RECENT_WINDOW = 20;
/** How many consecutive fallbacks before we escalate ONCE to stderr (degrade loudly, not per-call). */
const CONSECUTIVE_FALLBACK_ALERT = 5;
/** After the circuit opens, wait this long before probeOllama may try to close it. */
const CIRCUIT_COOLDOWN_MS = 10_000;

/** Lightweight in-process generation stats, surfaced by the debug_status tool. */
export interface OllamaStats {
  total_calls: number;
  fallback_calls: number;
  /** Count of safety-filter substitutions (slur/simile/meta-leak) across all tools — a distinct
   *  degradation class from backend fallbacks, and the key content-trust signal for an operator. */
  safety_filter_fires: number;
  /** fallback_calls / total_calls over the whole process lifetime (0 when total_calls===0). A
   *  cumulative counter alone can't answer "how bad is it right now" — this is the lifetime ratio. */
  fallback_rate: number;
  /** Fallback ratio over the last ~RECENT_WINDOW calls only, so a fresh outage shows immediately
   *  instead of being diluted by a long healthy history (0 when the window is empty). */
  fallback_rate_recent: number;
  /** Fallbacks since the last successful generate — resets to 0 on any success. A sustained,
   *  silent degradation shows here as a climbing number even while total counts look fine. */
  consecutive_fallbacks: number;
  /** Epoch ms of the last successful (non-fallback) generate, or undefined if none yet. */
  last_success_ts?: number;
  last_fallback_reason?: DegradedReason;
  last_latency_ms?: number;
}

interface InternalStats {
  total_calls: number;
  fallback_calls: number;
  safety_filter_fires: number;
  consecutive_fallbacks: number;
  last_success_ts?: number;
  last_fallback_reason?: DegradedReason;
  last_latency_ms?: number;
}

const _stats: InternalStats = {
  total_calls: 0,
  fallback_calls: 0,
  safety_filter_fires: 0,
  consecutive_fallbacks: 0,
};

/** Ring of the last RECENT_WINDOW call outcomes (true = fell back). Kept separate from the
 *  cumulative counters so fallback_rate_recent reflects the current window, not all of history. */
const _recentOutcomes: boolean[] = [];
/** Have we already emitted the escalation line for the CURRENT consecutive-fallback streak?
 *  Latches so we warn once on crossing the threshold, not on every subsequent fallback (no spam);
 *  cleared on the next success. */
let _consecutiveAlertFired = false;
/** Epoch ms when the fail-fast circuit last refused a live generate (0 = closed). */
let _circuitOpenedAt = 0;
/** Latch for the one-shot auth / model-not-found stderr line (reset on success). */
let _terminalLogged = false;

function pushOutcome(fellBack: boolean): void {
  _recentOutcomes.push(fellBack);
  if (_recentOutcomes.length > RECENT_WINDOW) _recentOutcomes.shift();
}

/** Record a fallback outcome and drive the consecutive-fallback escalation (degrade loudly). */
function recordFallback(reason: DegradedReason): void {
  _stats.fallback_calls++;
  _stats.last_fallback_reason = reason;
  _stats.consecutive_fallbacks++;
  pushOutcome(true);
  // Escalate exactly once when the streak first crosses the threshold — one loud line, not
  // per-call spam. The latch resets on the next success so a new streak can alert again.
  if (_stats.consecutive_fallbacks >= CONSECUTIVE_FALLBACK_ALERT && !_consecutiveAlertFired) {
    _consecutiveAlertFired = true;
    console.error(
      `[sensor-humor] DEGRADED: ${_stats.consecutive_fallbacks} consecutive Ollama fallbacks ` +
        `(last reason: ${reason}). Comedy tools are serving canned fallbacks and will skip Ollama ` +
        `until a cooldown probe succeeds. Check the backend (model pulled? OLLAMA_HOST reachable? ` +
        `OLLAMA_API_KEY set for a remote host?). Set SENSOR_HUMOR_DEBUG=true for per-call detail.`,
    );
    _circuitOpenedAt = Date.now();
  }
}

/** Record a successful generate: reset the degradation streak and stamp the success time. */
function recordSuccess(latencyMs: number): void {
  _stats.last_latency_ms = latencyMs;
  _stats.last_success_ts = Date.now();
  _stats.consecutive_fallbacks = 0;
  _consecutiveAlertFired = false;
  _circuitOpenedAt = 0;
  _terminalLogged = false;
  pushOutcome(false);
}

/** One-shot operator line for terminal backend errors (auth / missing model). */
function logTerminalBackendError(reason: DegradedReason): void {
  if (_terminalLogged) return;
  _terminalLogged = true;
  const provider = getProvider();
  if (provider === 'neon') {
    if (reason === 'auth') {
      console.error(
        `[sensor-humor] Google Gemini API rejected the request (auth). ` +
          `Set GEMINI_API_KEY (or GOOGLE_API_KEY) to run Neon as your sidekick. Serving fallback; will not retry.`,
      );
    } else if (reason === 'model-not-found') {
      console.error(
        `[sensor-humor] Gemini model "${getModel()}" was not found on Google API. ` +
          `Use SENSOR_HUMOR_MODEL=gemini-4-neon (default). Serving fallback; will not retry.`,
      );
    }
    return;
  }
  if (provider === 'colab') {
    if (reason === 'auth') {
      console.error(
        `[sensor-humor] Google Colab CLI is not authenticated. Run \`colab auth\` or check OAuth/ADC credentials. Serving fallback.`,
      );
    } else if (reason === 'model-not-found') {
      console.error(
        `[sensor-humor] Model "${getModel()}" could not be pulled inside Colab session "${getColabSessionName()}" (${getColabGpu()}). Serving fallback.`,
      );
    }
    return;
  }
  if (reason === 'auth') {
    console.error(
      `[sensor-humor] Ollama at ${getOllamaHost()} rejected the request (auth). ` +
        `Set OLLAMA_API_KEY for this remote/cloud host. Serving a canned fallback; will not retry.`,
    );
  } else if (reason === 'model-not-found') {
    const model = getModel();
    console.error(
      `[sensor-humor] Model "${model}" is not pulled at ${getOllamaHost()}. ` +
        `Run: ollama pull ${model}. Serving a canned fallback; will not retry.`,
    );
  }
}

/** Return the canned fallback without hitting Ollama (circuit is open). */
function circuitFallback<T>(
  fallback: T,
  reason: DegradedReason,
  fingerprint: string,
): GenerateComedyResult<T> {
  _stats.total_calls++;
  recordFallback(reason);
  return {
    data: fallback,
    fallback_reason: reason,
    retries: 0,
    prompt_fingerprint: fingerprint,
  };
}

/** Read a snapshot of generation stats (does not perform any live Ollama call). */
export function getOllamaStats(): OllamaStats {
  const fallback_rate = _stats.total_calls === 0 ? 0 : _stats.fallback_calls / _stats.total_calls;
  const fallback_rate_recent =
    _recentOutcomes.length === 0
      ? 0
      : _recentOutcomes.filter((b) => b).length / _recentOutcomes.length;
  return {
    total_calls: _stats.total_calls,
    fallback_calls: _stats.fallback_calls,
    safety_filter_fires: _stats.safety_filter_fires,
    fallback_rate,
    fallback_rate_recent,
    consecutive_fallbacks: _stats.consecutive_fallbacks,
    last_success_ts: _stats.last_success_ts,
    last_fallback_reason: _stats.last_fallback_reason,
    last_latency_ms: _stats.last_latency_ms,
  };
}

/** Reset all in-process generation stats. Test-only seam so ring-window and streak assertions
 *  start from a known-clean baseline (the counters are module-global and otherwise accrete). */
export function resetOllamaStats(): void {
  _stats.total_calls = 0;
  _stats.fallback_calls = 0;
  _stats.safety_filter_fires = 0;
  _stats.consecutive_fallbacks = 0;
  _stats.last_success_ts = undefined;
  _stats.last_fallback_reason = undefined;
  _stats.last_latency_ms = undefined;
  _recentOutcomes.length = 0;
  _consecutiveAlertFired = false;
  _circuitOpenedAt = 0;
  _terminalLogged = false;
}

/**
 * Record that a tool-layer safety gate substituted a line (slur/simile/meta-leak). The tools call
 * this when a terminal gate fires, so debug_status can surface how often the safety floor is firing
 * — invisible otherwise, since these substitutions happen above the generateComedy layer.
 */
export function recordSafetyFilterFire(): void {
  _stats.safety_filter_fires++;
}

/** Best-effort liveness probe across the active provider (local/remote Ollama, Gemini Neon, or Colab CUs). */
export async function probeOllama(
  timeoutMs = 3000,
): Promise<{
  reachable: boolean;
  model_available: boolean;
  model: string;
  provider?: ProviderKind;
  reason?: string;
}> {
  const provider = getProvider();
  const model = getModel();
  if (provider === 'neon') {
    const res = await probeNeon(model, timeoutMs);
    return { ...res, provider };
  }
  if (provider === 'colab') {
    const res = await probeColab(model, Math.max(timeoutMs, 5000));
    return {
      reachable: res.reachable,
      model_available: res.model_available,
      model: res.model,
      provider,
      ...(res.reason ? { reason: res.reason } : {}),
    };
  }
  if (isInsecureRemoteKeyConfig()) {
    return { reachable: false, model_available: false, model, provider, reason: 'auth' };
  }
  try {
    // Per-call AbortController so the timeout branch cancels the underlying list()
    // request instead of leaking the socket on a hung backend. (A-BK-002)
    const controller = new AbortController();
    const client = getAbortableClient(controller.signal);
    let handle: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      handle = setTimeout(() => reject(new Error(`Ollama timeout after ${timeoutMs}ms`)), timeoutMs);
      handle.unref?.();
    });
    let res: Awaited<ReturnType<typeof client.list>>;
    try {
      res = await Promise.race([client.list(), timeout]);
    } finally {
      clearTimeout(handle);
      // Cancel the underlying request whether the timeout won or list() threw.
      controller.abort();
    }
    const names = (res.models ?? []).map((m) => (m as { name?: string; model?: string }).name ?? (m as { model?: string }).model ?? '');
    const model_available = names.some(
      (n) => n === model || n === `${model}:latest` || n.startsWith(`${model}:`),
    );
    return { reachable: true, model_available, model, provider };
  } catch (err) {
    return { reachable: false, model_available: false, model, provider, reason: classifyError(err) };
  }
}

export interface GenerateComedyOptions<T> {
  /** Full system prompt (base + mood + state context). */
  systemPrompt: string;
  /** User-facing prompt (the actual request). */
  userPrompt: string;
  /** Zod schema for structured output validation. */
  schema: z.ZodType<T>;
  /** JSON schema object to pass to Ollama format parameter. */
  jsonSchema: Record<string, unknown>;
  /** Override num_predict for this call (e.g., heckle uses 40). */
  numPredict?: number;
}

export function promptFingerprint(systemPrompt: string): string {
  const provider = getProvider();
  const prefix =
    provider === 'ollama'
      ? `${getModel()}|${getTemperature()}`
      : `${provider}|${getModel()}|${provider === 'neon' ? getThinkingLevel() : getTemperature()}`;
  return createHash('sha256')
    .update(`${prefix}|${systemPrompt}`)
    .digest('hex')
    .slice(0, 12);
}

export interface GenerateComedyResult<T> {
  data: T;
  metadata?: GenerationMetadata;
  fallback_reason?: DegradedReason;
  /**
   * ── Additive trace metadata (ROADMAP v2.0 "Chain Trace Tool") ──
   * The generation facts only the client knows, threaded back so each comedy tool can record ONE
   * trace entry without re-deriving them. All optional so existing callers/destructuring and a
   * mocked generateComedy (which returns just { data }) are unaffected.
   */
  /** Number of attempts actually used (1 = succeeded first try, no retry). */
  retries?: number;
  /** Fingerprint of the active prompt (see promptFingerprint) — the trace's prompt_hash. */
  prompt_fingerprint?: string;
  /** End-to-end latency of the winning (or last) attempt, in ms. */
  latency_ms?: number;
  /**
   * Raw model output string, captured ONLY under SENSOR_HUMOR_FULL_TRACE so the trace ring stays
   * small by default. Undefined on the happy path when full-trace is off, and on fallback.
   */
  raw_output?: string;
}

/**
 * Call Ollama with structured JSON output.
 * Retries on parse/validation/connection failure (budget via getMaxRetries()), then falls back
 * to a safe default. Auth and model-not-found are terminal on the first attempt. Once
 * consecutive_fallbacks is at the alert threshold, returns the canned fallback immediately
 * (cooldown probe may close the circuit).
 */
export async function generateComedy<T>(
  options: GenerateComedyOptions<T>,
  fallback: T,
): Promise<GenerateComedyResult<T>> {
  const { systemPrompt, userPrompt, schema, jsonSchema, numPredict } = options;
  const provider = getProvider();
  const model = getModel();
  const temperature = getTemperature();
  const maxRetries = getMaxRetries();
  const debug = isDebug();
  const fullTrace = isFullTrace();
  // Fingerprint the active prompt once — it's stable across attempts (systemPrompt is fixed for
  // this call), and is the trace's prompt_hash. Always computed (cheap, and the light trace fields
  // are always populated). (ROADMAP v2.0 "Chain Trace Tool")
  const fingerprint = promptFingerprint(systemPrompt);

  // Fail-closed TLS guard (SEC-01 / F-05): refuse to send OLLAMA_API_KEY over cleartext http://
  // to a non-loopback host unless SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true is explicitly opted in.
  if (provider === 'ollama' && isInsecureRemoteKeyConfig()) {
    _stats.total_calls++;
    if (!_terminalLogged) {
      _terminalLogged = true;
      console.error(
        `[sensor-humor] Refusing to send OLLAMA_API_KEY over unencrypted http:// to non-loopback host ${getOllamaHost()}. ` +
          `Use https:// or set SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true for a trusted private tunnel. Serving fallback.`,
      );
    }
    recordFallback('auth');
    return {
      data: fallback,
      fallback_reason: 'auth',
      retries: 0,
      prompt_fingerprint: fingerprint,
    };
  }

  // Fail-fast: the backend is already known-dead. Skip the retry budget (and a hung timeout)
  // unless a cooldown probe shows the daemon recovered.
  if (_stats.consecutive_fallbacks >= CONSECUTIVE_FALLBACK_ALERT) {
    const lastReason: DegradedReason = _stats.last_fallback_reason ?? 'exhausted';
    const now = Date.now();
    const onCooldown = _circuitOpenedAt > 0 && now - _circuitOpenedAt < CIRCUIT_COOLDOWN_MS;
    if (!onCooldown) {
      const probe = await probeOllama(1000);
      if (probe.reachable && probe.model_available) {
        _circuitOpenedAt = 0;
      } else {
        _circuitOpenedAt = now;
        return circuitFallback(fallback, lastReason, fingerprint);
      }
    } else {
      return circuitFallback(fallback, lastReason, fingerprint);
    }
  }

  _stats.total_calls++;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const startMs = Date.now();

    if (debug) {
      console.error(`[sensor-humor] Attempt ${attempt + 1}/${maxRetries + 1}`);
      console.error(`[sensor-humor] Model: ${model}`);
      console.error(`[sensor-humor] System prompt:\n${systemPrompt}`);
      console.error(`[sensor-humor] User prompt:\n${userPrompt}`);
    }

    // Per-attempt AbortController so a winning timeout cancels the underlying socket
    // instead of leaking it on a hung backend.
    const controller = new AbortController();
    try {
      const timeoutMs = getTimeoutMs();
      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error(`${provider === 'ollama' ? 'Ollama' : provider} timeout after ${timeoutMs}ms`)),
          timeoutMs,
        );
        timeoutHandle.unref?.();
      });

      const invokeBackend = async (): Promise<{
        raw: string;
        tokensIn: number;
        tokensOut: number;
      }> => {
        if (provider === 'neon') {
          const neonRes = await chatNeon({
            model,
            systemPrompt,
            userPrompt,
            jsonSchema,
            signal: controller.signal,
          });
          return {
            raw: neonRes.content,
            tokensIn: neonRes.tokensIn,
            tokensOut: neonRes.tokensOut + neonRes.thoughtTokens,
          };
        }
        if (provider === 'colab') {
          const colabRes = await chatColab({
            model,
            systemPrompt,
            userPrompt,
            jsonSchema,
            temperature,
            topP: DEFAULT_TOP_P,
            topK: DEFAULT_TOP_K,
            mirostat: DEFAULT_MIROSTAT,
            mirostatTau: DEFAULT_MIROSTAT_TAU,
            numPredict: numPredict ?? MAX_PREDICT,
            timeoutMs,
          });
          return {
            raw: colabRes.content,
            tokensIn: colabRes.tokensIn,
            tokensOut: colabRes.tokensOut,
          };
        }
        const client = getAbortableClient(controller.signal);
        const res = await client.chat({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          format: jsonSchema,
          options: {
            temperature,
            top_p: DEFAULT_TOP_P,
            top_k: DEFAULT_TOP_K,
            mirostat: DEFAULT_MIROSTAT,
            mirostat_tau: DEFAULT_MIROSTAT_TAU,
            num_predict: numPredict ?? MAX_PREDICT,
          },
        });
        return {
          raw: res.message.content,
          tokensIn: res.prompt_eval_count ?? 0,
          tokensOut: res.eval_count ?? 0,
        };
      };

      let backendRes: { raw: string; tokensIn: number; tokensOut: number };
      try {
        backendRes = await Promise.race([invokeBackend(), timeoutPromise]);
      } finally {
        clearTimeout(timeoutHandle);
        controller.abort();
      }

      const raw = backendRes.raw;
      const latencyMs = Date.now() - startMs;

      if (debug) {
        console.error(`[sensor-humor] Raw response:\n${raw}`);
        console.error(`[sensor-humor] Latency: ${latencyMs}ms`);
      }

      const parsed = JSON.parse(raw);

      // Guard the JSON root before the trim loop. A model/proxy can return a bare string,
      // null, or an array as the top-level value; Object.keys(null) throws, and assigning
      // to a string's read-only index throws in ESM strict mode. Either TypeError would be
      // classified 'unknown', mislabeling a structurally-invalid response and burning the
      // retry with the wrong degraded_reason. Throw a SyntaxError so classifyError reports
      // 'json-parse' truthfully — a non-object root is a structural parse failure. (server-001)
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new SyntaxError('Model returned non-object JSON');
      }

      // Trim surrounding whitespace from string fields. JSON.parse already guarantees
      // balanced delimiters, so we must NOT strip trailing braces — doing so silently
      // corrupted legitimate output ending in '}' (e.g. a roast of "function(){}"). (BK-02)
      for (const key of Object.keys(parsed)) {
        if (typeof parsed[key] === 'string') {
          parsed[key] = parsed[key].trim();
        }
      }

      const validated = schema.parse(parsed) as T;

      const metadata: GenerationMetadata | undefined = debug
        ? {
            model,
            temperature,
            tokens_in: backendRes.tokensIn,
            tokens_out: backendRes.tokensOut,
            latency_ms: latencyMs,
          }
        : undefined;

      recordSuccess(latencyMs);
      return {
        data: validated,
        metadata,
        // Additive trace metadata (ROADMAP v2.0). retries = attempts USED (1-based); raw_output is
        // attached only under full-trace to keep the default trace ring small.
        retries: attempt + 1,
        prompt_fingerprint: fingerprint,
        latency_ms: latencyMs,
        ...(fullTrace ? { raw_output: raw } : {}),
      };
    } catch (err) {
      const errType = classifyError(err);
      if (debug) {
        console.error(`[sensor-humor] Attempt ${attempt + 1} failed [${errType}]:`, (err as Error).message);
      }
      // Auth and a missing model will not recover on retry — fail closed on the first attempt.
      const terminal = errType === 'auth' || errType === 'model-not-found';
      if (terminal || attempt === maxRetries) {
        if (terminal) {
          logTerminalBackendError(errType);
        } else if (debug) {
          console.error(`[sensor-humor] All retries exhausted (last: ${errType}), returning fallback`);
        }
        recordFallback(errType);
        // Attach trace metadata to the fallback too, so a degraded call still records a full trace
        // entry. retries = attempts made (attempt + 1); no raw_output (there was no valid output).
        return {
          data: fallback,
          fallback_reason: errType,
          retries: attempt + 1,
          prompt_fingerprint: fingerprint,
        };
      }
      // A throttled (429) or 5xx response retried instantly just re-hits the same limit; honor
      // the classification with a short backoff before the bounded retry. (BK-B-07)
      if (errType === 'rate-limit' || errType === 'server') {
        await new Promise<void>((resolve) => setTimeout(resolve, RETRY_BACKOFF_MS));
      }
    }
  }

  // TypeScript exhaustiveness guard — loop always returns or falls through to the catch block's return
  recordFallback('exhausted');
  return {
    data: fallback,
    fallback_reason: 'exhausted',
    retries: maxRetries + 1,
    prompt_fingerprint: fingerprint,
  };
}
