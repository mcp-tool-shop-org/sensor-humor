/**
 * Sliding-window MCP tool call rate limiter for LLM-backed comedy generation tools.
 *
 * Protects paid cloud inference backends (Google Gemini 4 Neon & Google Colab Compute Units)
 * and local CPU/GPU daemons against runaway host-agent retry loops.
 *
 * Configured via `SENSOR_HUMOR_MAX_CALLS_PER_MIN` (default: 60, range: 0..600; 0 disables).
 */

const DEFAULT_MAX_CALLS_PER_MIN = 60;
const WINDOW_MS = 60_000;

export class ToolRateLimitError extends Error {
  readonly retryAfterMs: number;
  readonly limitPerMin: number;

  constructor(toolName: string, limitPerMin: number, retryAfterMs: number) {
    const secs = Math.max(1, Math.ceil(retryAfterMs / 1000));
    super(
      `Rate limit exceeded for "${toolName}" (${limitPerMin} calls/min cap via SENSOR_HUMOR_MAX_CALLS_PER_MIN). Retry in ~${secs}s.`,
    );
    this.name = 'ToolRateLimitError';
    this.limitPerMin = limitPerMin;
    this.retryAfterMs = retryAfterMs;
  }
}

export function getMaxCallsPerMin(): number {
  const raw = process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN;
  if (raw === undefined || raw.trim() === '') return DEFAULT_MAX_CALLS_PER_MIN;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 600) {
    if (process.env.SENSOR_HUMOR_DEBUG === 'true') {
      console.error(
        `[sensor-humor] Invalid SENSOR_HUMOR_MAX_CALLS_PER_MIN="${raw}" (want 0..600); falling back to ${DEFAULT_MAX_CALLS_PER_MIN}`,
      );
    }
    return DEFAULT_MAX_CALLS_PER_MIN;
  }
  return parsed;
}

const callTimestamps: number[] = [];
let throttledCount = 0;

function pruneExpired(now: number): void {
  const cutoff = now - WINDOW_MS;
  while (callTimestamps.length > 0 && callTimestamps[0]! <= cutoff) {
    callTimestamps.shift();
  }
}

/**
 * Enforce the sliding 60-second rate limit for an MCP-invoked generation tool.
 * Throws `ToolRateLimitError` (classified as structured `code: "rate-limit"`) when over budget.
 */
export function enforceToolRateLimit(toolName: string, now = Date.now()): void {
  const limit = getMaxCallsPerMin();
  if (limit === 0) return;

  pruneExpired(now);
  if (callTimestamps.length >= limit) {
    throttledCount += 1;
    const oldest = callTimestamps[0] ?? now;
    const retryAfterMs = Math.max(250, oldest + WINDOW_MS - now);
    throw new ToolRateLimitError(toolName, limit, retryAfterMs);
  }
  callTimestamps.push(now);
}

export interface RateLimitSnapshot {
  readonly enabled: boolean;
  readonly max_calls_per_min: number;
  readonly calls_in_last_min: number;
  readonly throttled_total: number;
}

export function getRateLimitSnapshot(now = Date.now()): RateLimitSnapshot {
  const limit = getMaxCallsPerMin();
  pruneExpired(now);
  return {
    enabled: limit > 0,
    max_calls_per_min: limit,
    calls_in_last_min: callTimestamps.length,
    throttled_total: throttledCount,
  };
}

export function resetToolRateLimiter(): void {
  callTimestamps.length = 0;
  throttledCount = 0;
}
