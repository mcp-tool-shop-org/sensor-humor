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

import { createHash } from 'node:crypto';
import { isIPv4 } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { escapeVoiceMarkup, type ComedicVoiceDirective } from '@mcptoolshop/voice-soundboard-core';
import type { SidecarAudioReceipt } from '../types.js';
import { splitDirectiveTwoChunks } from '../character/ssml-compiler.js';

const DEFAULT_SIDECAR_TIMEOUT_MS = 12_000;

export type VoiceSpeakToolArgs = {
  text: string;
  mood: ComedicVoiceDirective['mood'];
  directive: ComedicVoiceDirective;
  sfx: boolean;
};

export type VoiceInnerMonologueToolArgs = {
  text: string;
  category: 'observation';
};

export type SidecarToolName = 'voice_speak' | 'voice_inner_monologue';
export type SidecarToolArgs = VoiceSpeakToolArgs | VoiceInnerMonologueToolArgs;

export interface SidecarToolResult {
  payload: Record<string, unknown>;
  isError: boolean;
}

export interface SidecarInvoker {
  callTool(name: 'voice_speak', args: VoiceSpeakToolArgs): Promise<SidecarToolResult>;
  callTool(name: 'voice_inner_monologue', args: VoiceInnerMonologueToolArgs): Promise<SidecarToolResult>;
  callTool(name: SidecarToolName, args: SidecarToolArgs): Promise<SidecarToolResult>;
  close?(): Promise<void>;
}

function buildVoiceSpeakArgs(directive: ComedicVoiceDirective): VoiceSpeakToolArgs {
  return {
    text: directive.ssmlLiteText,
    mood: directive.mood,
    directive,
    sfx: Boolean(directive.sfx),
  };
}

function serializeSidecarToolArgs(args: SidecarToolArgs): Record<string, unknown> {
  if ('directive' in args) {
    return {
      text: args.text,
      mood: args.mood,
      directive: args.directive,
      sfx: args.sfx,
    };
  }
  return {
    text: args.text,
    category: args.category,
  };
}

function isTextContentBlock(value: unknown): value is { type: 'text'; text: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    value.type === 'text' &&
    'text' in value &&
    typeof value.text === 'string'
  );
}

function isLoopbackHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return (
    h === 'localhost' ||
    h === '::1' ||
    h === '0:0:0:0:0:0:0:1' ||
    (isIPv4(h) && h.startsWith('127.'))
  );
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
  const client = new Client({ name: 'sensor-humor-sidecar', version: '1.7.1' });
  await client.connect(transport);

  return {
    async callTool(name: SidecarToolName, args: SidecarToolArgs): Promise<SidecarToolResult> {
      const res = await client.callTool({ name, arguments: serializeSidecarToolArgs(args) });
      const contentArr = Array.isArray(res.content) ? res.content : [];
      const firstText = contentArr.find(isTextContentBlock)?.text;
      let payload: Record<string, unknown> = {};
      if (firstText) {
        try {
          const parsed: unknown = JSON.parse(firstText);
          if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
            payload = Object.fromEntries(Object.entries(parsed));
          } else {
            payload = { raw: firstText };
          }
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
  const tokenDigest = token ? createHash('sha256').update(token).digest('hex') : 'noauth';
  const key = `${endpoint.href}|${tokenDigest}`;
  if (cachedInvoker && cachedClientKey === key) {
    return cachedInvoker;
  }
  if (cachedInvoker?.close) {
    await cachedInvoker.close().catch(() => undefined);
  }
  cachedInvoker = null;
  cachedClientKey = null;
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
        .catch((): SidecarToolResult => ({ payload: {}, isError: true }));
      subtextEmitted = !monoRes.isError && Boolean(monoRes.payload.accepted ?? true);
    }

    const split = isSidecarTwoChunkEnabled() ? splitDirectiveTwoChunks(directive) : null;
    if (split && split.isTwoChunk && split.punchlinePlainText) {
      const setupDirective: ComedicVoiceDirective = {
        ...directive,
        plainText: split.setupPlainText,
        ssmlLiteText: split.setupSsml,
        prosody: {
          ...directive.prosody,
          prePunchBeatMs: 0,
        },
      };
      // Apply punchlineRateMultiplier via prosody.rateMultiplier only (omit the relative
      // <prosody rate="..."> wrapper from split.punchlineSsml) because voice-soundboard
      // multiplies resolved base speed by SSML <prosody rate>, which would double-apply it.
      const punchRateMultiplier =
        directive.prosody.punchlineRateMultiplier ?? directive.prosody.rateMultiplier;
      const punchInner = escapeVoiceMarkup(split.punchlinePlainText, {
        forSsml: true,
        singleLine: true,
      });
      const punchDirective: ComedicVoiceDirective = {
        ...directive,
        plainText: split.punchlinePlainText,
        ssmlLiteText: `<speak><break time="${split.prePunchPauseMs}ms"/> ${punchInner}</speak>`,
        prosody: {
          ...directive.prosody,
          rateMultiplier: punchRateMultiplier,
          prePunchBeatMs: split.prePunchPauseMs,
        },
      };

      // Synthesize setup chunk first so single-process TTS bridges (soundboard_bridge stdin loop)
      // deterministically prioritize chunk 1 (cutting TTFA in half while chunk 2 synthesizes well
      // inside chunk 1's ~2s playback window, and working seamlessly at default --max-concurrent=1).
      const res1 = await withTimeout(
        invoker.callTool('voice_speak', buildVoiceSpeakArgs(setupDirective)),
        timeoutMs,
      );
      const ttfaMs = Math.round(performance.now() - startedAt);
      if (res1.isError) {
        throw new Error(String(res1.payload.message ?? res1.payload.code ?? 'Sidecar chunk 1 failed'));
      }

      const p1 =
        typeof res1.payload.audioPath === 'string' && res1.payload.audioPath.length > 0
          ? res1.payload.audioPath
          : undefined;
      const dur1 = typeof res1.payload.durationMs === 'number' ? res1.payload.durationMs : 0;
      const voiceUsed1 = String(
        res1.payload.voiceUsed ?? directive.prosody.engineHints?.kokoro?.voice ?? 'unknown',
      );
      const traceId1 = typeof res1.payload.traceId === 'string' ? res1.payload.traceId : undefined;

      let res2: SidecarToolResult;
      try {
        res2 = await withTimeout(
          invoker.callTool('voice_speak', buildVoiceSpeakArgs(punchDirective)),
          timeoutMs,
        );
        if (res2.isError) {
          throw new Error(String(res2.payload.message ?? res2.payload.code ?? 'Sidecar chunk 2 failed'));
        }
      } catch (chunk2Err) {
        if (!testInvokerOverride) {
          await shutdownSidecarBridge();
        }
        const reason = chunk2Err instanceof Error ? chunk2Err.message : String(chunk2Err);
        if (process.env.SENSOR_HUMOR_DEBUG === 'true') {
          console.error(`[sensor-humor] Sidecar chunk 2 skipped/degraded: ${reason}`);
        }
        return {
          ...(p1 ? { audio_path: p1, audio_paths: [p1] } : {}),
          duration_ms: dur1,
          ttfa_ms: ttfaMs,
          chunks: 1,
          voice_used: voiceUsed1,
          ...(traceId1 ? { trace_id: traceId1 } : {}),
          ...(subtextEmitted ? { subtext_emitted: true } : {}),
          degraded_audio: true,
          degraded_audio_reason: reason,
        };
      }

      const p2 =
        typeof res2.payload.audioPath === 'string' && res2.payload.audioPath.length > 0
          ? res2.payload.audioPath
          : undefined;
      const audioPaths = [p1, p2].filter((p): p is string => Boolean(p));
      const dur2 = typeof res2.payload.durationMs === 'number' ? res2.payload.durationMs : 0;

      return {
        ...(p1 ? { audio_path: p1 } : {}),
        ...(audioPaths.length > 0 ? { audio_paths: audioPaths } : {}),
        duration_ms: dur1 + dur2,
        ttfa_ms: ttfaMs,
        chunks: 2,
        voice_used: voiceUsed1,
        ...(traceId1 ? { trace_id: traceId1 } : {}),
        ...(subtextEmitted ? { subtext_emitted: true } : {}),
      };
    }

    // Single-chunk synthesis
    const singleRes = await withTimeout(
      invoker.callTool('voice_speak', buildVoiceSpeakArgs(directive)),
      timeoutMs,
    );
    const ttfaMs = Math.round(performance.now() - startedAt);
    if (singleRes.isError) {
      throw new Error(String(singleRes.payload.message ?? singleRes.payload.code ?? 'Sidecar synthesis failed'));
    }

    const audioPath =
      typeof singleRes.payload.audioPath === 'string' && singleRes.payload.audioPath.length > 0
        ? singleRes.payload.audioPath
        : undefined;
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
