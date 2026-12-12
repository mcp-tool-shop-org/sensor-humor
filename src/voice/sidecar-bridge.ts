/**
 * Direct Localhost MCP Sidecar Bridge -> @mcptoolshop/voice-soundboard-mcp.
 *
 * Architecture (Doc 2 Pattern B/C):
 * - Eliminates the ~850 ms host-LLM relay round-trip by forwarding validated
 *   `ComedicVoiceDirective` v2 payloads straight to a running `voice-soundboard-mcp`
 *   HTTP sidecar (`SENSOR_HUMOR_SOUNDBOARD_URL`, e.g. `http://127.0.0.1:11435/mcp`).
 * - Supports 2-chunk setup -> punchline cue streaming (`SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK`,
 *   default `true`) so Time-To-First-Audio (TTFA) lands as soon as the setup clause finishes
 *   synthesizing while the punchline synthesizes concurrently or next in queue.
 * - Routes covert `sidekick_react.subtext` to `voice_inner_monologue` when
 *   `SENSOR_HUMOR_SOUNDBOARD_AMBIENT=true`.
 * - Security parity: refuses to send `SENSOR_HUMOR_SOUNDBOARD_TOKEN` over unencrypted
 *   non-loopback `http://` unless `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true`.
 * - Graceful degradation: sidecar errors NEVER fail the comedy tool response.
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { ComedicVoiceDirective } from '@mcptoolshop/voice-soundboard-core';
import type { SidecarAudioReceipt } from '../types.js';
import { splitDirectiveTwoChunks } from '../character/ssml-compiler.js';

const DEFAULT_SIDECAR_TIMEOUT_MS = 12_000;

export interface SidecarInvoker {
  callTool(name: string, args: Record<string, unknown>): Promise<{ payload: Record<string, unknown>; isError: boolean }>;
  close?(): Promise<void>;
}

function isLoopbackHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h.startsWith('127.');
}

export function getSidecarUrl(): string | undefined {
  const raw = process.env.SENSOR_HUMOR_SOUNDBOARD_URL?.trim();
  return raw && raw.length > 0 ? raw : undefined;
}

export function getSidecarToken(): string | undefined {
  const raw = process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN?.trim();
  return raw && raw.length > 0 ? raw : undefined;
}

export function isSidecarAmbientEnabled(): boolean {
  return process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT === 'true';
}

export function isSidecarTwoChunkEnabled(): boolean {
  return process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK !== 'false';
}

export function getSidecarTimeoutMs(): number {
  const raw = process.env.SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS;
  if (!raw) return DEFAULT_SIDECAR_TIMEOUT_MS;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 500 && n <= 60_000 ? n : DEFAULT_SIDECAR_TIMEOUT_MS;
}

/**
 * Enforce TLS (`https://`) whenever a sidecar auth token targets a non-loopback host,
 * matching `src/ollama.ts` and `src/providers/neon.ts`.
 */
export function validateSidecarEndpointSecurity(urlStr: string, token: string | undefined): URL {
  const parsed = new URL(urlStr);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported sidecar protocol "${parsed.protocol}" (expected http: or https:)`);
  }
  if (
    token &&
    parsed.protocol === 'http:' &&
    !isLoopbackHostname(parsed.hostname) &&
    process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP !== 'true'
  ) {
    throw new Error(
      `Refusing to send SENSOR_HUMOR_SOUNDBOARD_TOKEN over unencrypted http:// to non-loopback host "${parsed.hostname}". Use https:// or set SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true for a trusted private tunnel.`,
    );
  }
  return parsed;
}

let cachedClientKey: string | null = null;
let cachedInvoker: SidecarInvoker | null = null;
let testInvokerOverride: SidecarInvoker | null = null;

/** Test hook allowing deterministic in-memory MCP transport injection without monkeypatching globals. */
export function setSidecarInvokerForTests(invoker: SidecarInvoker | null): void {
  testInvokerOverride = invoker;
}

async function createStreamableHttpInvoker(endpoint: URL, token?: string): Promise<SidecarInvoker> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: Object.keys(headers).length > 0 ? { headers } : undefined,
  });
  const client = new Client({ name: 'sensor-humor-sidecar', version: '1.6.0' });
  await client.connect(transport);

  return {
    async callTool(name: string, args: Record<string, unknown>) {
      const res = await client.callTool({ name, arguments: args });
      const contentArr = Array.isArray(res.content) ? res.content : [];
      const firstText = contentArr.find(
        (c): c is { type: 'text'; text: string } =>
          typeof c === 'object' && c !== null && 'type' in c && c.type === 'text' && typeof (c as { text?: unknown }).text === 'string',
      )?.text;
      let payload: Record<string, unknown> = {};
      if (firstText) {
        try {
          payload = JSON.parse(firstText) as Record<string, unknown>;
        } catch {
          payload = { raw: firstText };
        }
      }
      return { payload, isError: Boolean(res.isError) };
    },
    async close() {
      await client.close().catch(() => undefined);
    },
  };
}

async function getOrConnectInvoker(urlStr: string, token?: string): Promise<SidecarInvoker> {
  if (testInvokerOverride) return testInvokerOverride;
  const endpoint = validateSidecarEndpointSecurity(urlStr, token);
  const key = `${endpoint.href}|${token ? 'auth' : 'noauth'}`;
  if (cachedInvoker && cachedClientKey === key) {
    return cachedInvoker;
  }
  if (cachedInvoker?.close) {
    await cachedInvoker.close().catch(() => undefined);
  }
  const invoker = await createStreamableHttpInvoker(endpoint, token);
  cachedClientKey = key;
  cachedInvoker = invoker;
  return invoker;
}

export async function shutdownSidecarBridge(): Promise<void> {
  if (cachedInvoker?.close) {
    await cachedInvoker.close().catch(() => undefined);
  }
  cachedInvoker = null;
  cachedClientKey = null;
}

export function getSidecarStatusSnapshot(): {
  configured: boolean;
  url?: string;
  token_set: boolean;
  ambient_subtext: boolean;
  two_chunk_streaming: boolean;
} {
  const url = getSidecarUrl();
  return {
    configured: Boolean(url || testInvokerOverride),
    ...(url ? { url } : {}),
    token_set: Boolean(getSidecarToken()),
    ambient_subtext: isSidecarAmbientEnabled(),
    two_chunk_streaming: isSidecarTwoChunkEnabled(),
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Sidecar synthesis timed out after ${timeoutMs}ms`)), timeoutMs);
    timer.unref?.();
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * Optionally synthesize `directive` on the configured localhost `voice-soundboard-mcp` sidecar.
 *
 * Runs when:
 * - `autoSpeak === true`, OR
 * - `autoSpeak !== false` and `SENSOR_HUMOR_SOUNDBOARD_URL` (or test invoker) is configured.
 */
export async function maybeSynthesizeViaSidecar(
  directive: ComedicVoiceDirective,
  autoSpeak?: boolean,
): Promise<SidecarAudioReceipt | undefined> {
  const url = getSidecarUrl();
  const hasEndpoint = Boolean(url || testInvokerOverride);
  if (autoSpeak === false) return undefined;
  if (!hasEndpoint && !autoSpeak) return undefined;
  if (!hasEndpoint && autoSpeak) {
    return {
      duration_ms: 0,
      ttfa_ms: 0,
      chunks: 0,
      voice_used: directive.prosody.engineHints?.kokoro?.voice ?? 'unknown',
      degraded_audio: true,
      degraded_audio_reason: 'SENSOR_HUMOR_SOUNDBOARD_URL is not configured',
    };
  }

  const startedAt = performance.now();
  const timeoutMs = getSidecarTimeoutMs();

  try {
    const invoker = await withTimeout(getOrConnectInvoker(url ?? 'http://127.0.0.1:11435/mcp', getSidecarToken()), timeoutMs);

    // Fire covert subtext to voice_inner_monologue asynchronously when ambient mode is enabled
    let subtextEmitted = false;
    if (directive.subtext && isSidecarAmbientEnabled()) {
      const monoRes = await invoker
        .callTool('voice_inner_monologue', {
          text: directive.subtext.slice(0, 500),
          category: 'observation',
        })
        .catch(() => ({ payload: {} as Record<string, unknown>, isError: true }));
      subtextEmitted = !monoRes.isError && Boolean(monoRes.payload.accepted ?? true);
    }

    const split = isSidecarTwoChunkEnabled() ? splitDirectiveTwoChunks(directive) : null;
    if (split && split.isTwoChunk && split.punchlineSsml && split.punchlinePlainText) {
      const setupDirective: ComedicVoiceDirective = {
        ...directive,
        plainText: split.setupPlainText,
        ssmlLiteText: split.setupSsml,
        prosody: {
          ...directive.prosody,
          prePunchBeatMs: 0,
        },
      };
      const punchInner = split.punchlineSsml.replace(/^<speak>|<\/speak>$/g, '');
      const punchDirective: ComedicVoiceDirective = {
        ...directive,
        plainText: split.punchlinePlainText,
        ssmlLiteText: `<speak><break time="${split.prePunchPauseMs}ms"/> ${punchInner}</speak>`,
        prosody: {
          ...directive.prosody,
          rateMultiplier: directive.prosody.punchlineRateMultiplier ?? directive.prosody.rateMultiplier,
          prePunchBeatMs: split.prePunchPauseMs,
        },
      };

      // Synthesize setup chunk first so single-process TTS bridges (soundboard_bridge stdin loop)
      // deterministically prioritize chunk 1 (cutting TTFA in half while chunk 2 synthesizes well
      // inside chunk 1's ~2s playback window, and working seamlessly at default --max-concurrent=1).
      const res1 = await withTimeout(
        invoker.callTool('voice_speak', {
          text: setupDirective.ssmlLiteText,
          mood: setupDirective.mood,
          directive: setupDirective as unknown as Record<string, unknown>,
          sfx: Boolean(setupDirective.sfx),
        }),
        timeoutMs,
      );
      const ttfaMs = Math.round(performance.now() - startedAt);
      if (res1.isError) {
        throw new Error(String(res1.payload.message ?? res1.payload.code ?? 'Sidecar chunk 1 failed'));
      }

      const res2 = await withTimeout(
        invoker.callTool('voice_speak', {
          text: punchDirective.ssmlLiteText,
          mood: punchDirective.mood,
          directive: punchDirective as unknown as Record<string, unknown>,
          sfx: Boolean(punchDirective.sfx),
        }),
        timeoutMs,
      );
      if (res2.isError) {
        throw new Error(String(res2.payload.message ?? res2.payload.code ?? 'Sidecar chunk 2 failed'));
      }

      const p1 = typeof res1.payload.audioPath === 'string' ? res1.payload.audioPath : undefined;
      const p2 = typeof res2.payload.audioPath === 'string' ? res2.payload.audioPath : undefined;
      const audioPaths = [p1, p2].filter((p): p is string => Boolean(p));
      const dur1 = typeof res1.payload.durationMs === 'number' ? res1.payload.durationMs : 0;
      const dur2 = typeof res2.payload.durationMs === 'number' ? res2.payload.durationMs : 0;

      return {
        ...(p1 ? { audio_path: p1 } : {}),
        ...(audioPaths.length > 0 ? { audio_paths: audioPaths } : {}),
        duration_ms: dur1 + dur2,
        ttfa_ms: ttfaMs,
        chunks: 2,
        voice_used: String(res1.payload.voiceUsed ?? directive.prosody.engineHints?.kokoro?.voice ?? 'unknown'),
        ...(typeof res1.payload.traceId === 'string' ? { trace_id: res1.payload.traceId } : {}),
        ...(subtextEmitted ? { subtext_emitted: true } : {}),
      };
    }

    // Single-chunk synthesis
    const singleRes = await withTimeout(
      invoker.callTool('voice_speak', {
        text: directive.ssmlLiteText,
        mood: directive.mood,
        directive: directive as unknown as Record<string, unknown>,
        sfx: Boolean(directive.sfx),
      }),
      timeoutMs,
    );
    const ttfaMs = Math.round(performance.now() - startedAt);
    if (singleRes.isError) {
      throw new Error(String(singleRes.payload.message ?? singleRes.payload.code ?? 'Sidecar synthesis failed'));
    }

    const audioPath = typeof singleRes.payload.audioPath === 'string' ? singleRes.payload.audioPath : undefined;
    return {
      ...(audioPath ? { audio_path: audioPath, audio_paths: [audioPath] } : {}),
      duration_ms: typeof singleRes.payload.durationMs === 'number' ? singleRes.payload.durationMs : 0,
      ttfa_ms: ttfaMs,
      chunks: 1,
      voice_used: String(singleRes.payload.voiceUsed ?? directive.prosody.engineHints?.kokoro?.voice ?? 'unknown'),
      ...(typeof singleRes.payload.traceId === 'string' ? { trace_id: singleRes.payload.traceId } : {}),
      ...(subtextEmitted ? { subtext_emitted: true } : {}),
    };
  } catch (err) {
    // Drop cached client on transport failure so next call reconnects cleanly
    if (!testInvokerOverride) {
      await shutdownSidecarBridge();
    }
    const reason = err instanceof Error ? err.message : String(err);
    if (process.env.SENSOR_HUMOR_DEBUG === 'true') {
      console.error(`[sensor-humor] Sidecar synthesis skipped/degraded: ${reason}`);
    }
    return {
      duration_ms: 0,
      ttfa_ms: Math.round(performance.now() - startedAt),
      chunks: 0,
      voice_used: directive.prosody.engineHints?.kokoro?.voice ?? 'unknown',
      degraded_audio: true,
      degraded_audio_reason: reason,
    };
  }
}
