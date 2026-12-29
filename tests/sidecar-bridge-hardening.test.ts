import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type { ComedicVoiceDirective } from '@mcptoolshop/voice-soundboard-core';
import { buildVoiceDirective } from '../src/character/voice-director.js';
import { splitDirectiveTwoChunks } from '../src/character/ssml-compiler.js';
import {
  getSidecarStatusSnapshot,
  getSidecarTimeoutMs,
  getSidecarToken,
  getSidecarUrl,
  isSidecarAmbientEnabled,
  isSidecarTwoChunkEnabled,
  maybeSynthesizeViaSidecar,
  setSidecarInvokerForTests,
  shutdownSidecarBridge,
  validateSidecarEndpointSecurity,
  type SidecarInvoker,
  type SidecarToolArgs,
  type SidecarToolName,
} from '../src/voice/sidecar-bridge.js';

const SIDECAR_ENV_KEYS = [
  'SENSOR_HUMOR_SOUNDBOARD_URL',
  'SENSOR_HUMOR_SOUNDBOARD_TOKEN',
  'SENSOR_HUMOR_SOUNDBOARD_AMBIENT',
  'SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK',
  'SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS',
  'SENSOR_HUMOR_ALLOW_INSECURE_HTTP',
  'SENSOR_HUMOR_DEBUG',
] as const;

type SidecarEnvKey = (typeof SIDECAR_ENV_KEYS)[number];

interface RecordedHttpCall {
  method: string;
  url: string;
  authorization?: string;
  rpcMethod?: string;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
}

interface MockMcpToolResponse {
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string }
  >;
  isError?: boolean;
}

/**
 * Ephemeral localhost Streamable HTTP MCP server bound to 127.0.0.1:0 so tests exercise the
 * real Client + StreamableHTTPClientTransport + createStreamableHttpInvoker + SHA-256 token cache
 * completely offline without monkeypatching transport internals.
 */
async function startLocalMcpSidecar(
  onToolCall: (name: string, args: Record<string, unknown>, callIdx: number) => MockMcpToolResponse,
): Promise<{
  baseUrl: string;
  requests: RecordedHttpCall[];
  close: () => Promise<void>;
}> {
  const requests: RecordedHttpCall[] = [];
  let toolCallCount = 0;

  const server = http.createServer((req, res) => {
    const reqMethod = req.method ?? 'GET';
    const reqUrl = req.url ?? '/';
    const authorization =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;

    if (reqMethod === 'GET') {
      res.writeHead(405, { Allow: 'POST, DELETE' });
      res.end();
      return;
    }

    if (reqMethod === 'DELETE') {
      requests.push({ method: reqMethod, url: reqUrl, authorization });
      res.writeHead(204);
      res.end();
      return;
    }

    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let rpc: { id?: string | number; method?: string; params?: Record<string, unknown> } = {};
      try {
        rpc = JSON.parse(rawBody) as typeof rpc;
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' } }));
        return;
      }

      if (rpc.method === 'initialize') {
        requests.push({
          method: reqMethod,
          url: reqUrl,
          authorization,
          rpcMethod: rpc.method,
        });
        const protocolVersion =
          typeof rpc.params?.protocolVersion === 'string' ? rpc.params.protocolVersion : '2025-03-26';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: rpc.id,
            result: {
              protocolVersion,
              capabilities: { tools: {} },
              serverInfo: { name: 'test-voice-soundboard', version: '1.0.0' },
            },
          }),
        );
        return;
      }

      if (rpc.id === undefined) {
        requests.push({
          method: reqMethod,
          url: reqUrl,
          authorization,
          rpcMethod: rpc.method,
        });
        res.writeHead(202);
        res.end();
        return;
      }

      if (rpc.method === 'tools/call') {
        const toolName = typeof rpc.params?.name === 'string' ? rpc.params.name : '';
        const toolArgs =
          typeof rpc.params?.arguments === 'object' && rpc.params.arguments !== null
            ? (rpc.params.arguments as Record<string, unknown>)
            : {};
        toolCallCount += 1;
        requests.push({
          method: reqMethod,
          url: reqUrl,
          authorization,
          rpcMethod: rpc.method,
          toolName,
          toolArgs,
        });
        const result = onToolCall(toolName, toolArgs, toolCallCount);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: rpc.id, result }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: rpc.id, result: {} }));
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}/mcp`;

  return {
    baseUrl,
    requests,
    async close() {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

function makeTwoChunkDirective(subtext?: string): ComedicVoiceDirective {
  const { voice_directive } = buildVoiceDirective({
    mood: 'dry',
    text: 'Compiled cleanly on the first run; obviously staging is already on fire.',
    beat: 'the-tell',
    ...(subtext ? { subtext } : {}),
  });
  expect(splitDirectiveTwoChunks(voice_directive).isTwoChunk).toBe(true);
  return voice_directive;
}

function makeSingleChunkDirective(): ComedicVoiceDirective {
  const { voice_directive } = buildVoiceDirective({
    mood: 'dry',
    text: 'Ship it anyway.',
    beat: 'deadpan',
  });
  expect(splitDirectiveTwoChunks(voice_directive).isTwoChunk).toBe(false);
  return voice_directive;
}

describe('Sidecar Bridge Hardening (loopback TLS, token rotation cache, partial chunks & offline branches)', () => {
  const savedEnv: Partial<Record<SidecarEnvKey, string | undefined>> = {};

  beforeEach(() => {
    for (const key of SIDECAR_ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    setSidecarInvokerForTests(null);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setSidecarInvokerForTests(null);
    await shutdownSidecarBridge();
    for (const key of SIDECAR_ENV_KEYS) {
      const prev = savedEnv[key];
      if (prev === undefined) delete process.env[key];
      else process.env[key] = prev;
    }
  });

  describe('Strict IPv4 loopback & TLS endpoint security (c7cf93e7)', () => {
    it('refuses cleartext http:// token transmission to 127.* non-loopback domains and remote IPs', () => {
      for (const badUrl of [
        'http://127.example.com:11435/mcp',
        'http://127.0.0.1.evil.test:11435/mcp',
        'http://127.localhost.example:11435/mcp',
        'http://203.0.113.10:11435/mcp',
        'http://192.168.1.50:11435/mcp',
      ]) {
        expect(() => validateSidecarEndpointSecurity(badUrl, 'dummy-marker-token')).toThrow(
          /Refusing to send SENSOR_HUMOR_SOUNDBOARD_TOKEN over unencrypted http:\/\//,
        );
      }
    });

    it('allows strict IPv4 loopback, localhost (case-insensitive), IPv6 loopback, https://, and insecure opt-in', () => {
      for (const okUrl of [
        'http://127.0.0.1:11435/mcp',
        'http://127.0.0.2:11435/mcp',
        'http://127.255.255.254:11435/mcp',
        'http://localhost:11435/mcp',
        'http://LOCALHOST:11435/mcp',
        'http://[::1]:11435/mcp',
        'http://[0:0:0:0:0:0:0:1]:11435/mcp',
        'https://127.example.com:11435/mcp',
        'https://203.0.113.10:11435/mcp',
      ]) {
        const parsed = validateSidecarEndpointSecurity(okUrl, 'dummy-marker-token');
        expect(parsed).toBeInstanceOf(URL);
      }

      // Unauthenticated http:// to non-loopback is permitted when no token is present
      expect(
        validateSidecarEndpointSecurity('http://127.example.com:11435/mcp', undefined).hostname,
      ).toBe('127.example.com');

      // Explicit insecure override allows cleartext token transmission
      process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP = 'true';
      expect(
        validateSidecarEndpointSecurity('http://127.example.com:11435/mcp', 'dummy-marker-token')
          .hostname,
      ).toBe('127.example.com');
    });

    it('rejects non-HTTP(S) protocols and surfaces cleartext refusal gracefully in maybeSynthesizeViaSidecar', async () => {
      expect(() => validateSidecarEndpointSecurity('ftp://127.0.0.1:11435/mcp', undefined)).toThrow(
        /Unsupported sidecar protocol "ftp:"/,
      );

      process.env.SENSOR_HUMOR_SOUNDBOARD_URL = 'http://127.example.com:11435/mcp';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN = 'dummy-marker-token';
      const receipt = await maybeSynthesizeViaSidecar(makeSingleChunkDirective(), true);
      expect(receipt).toBeDefined();
      expect(receipt!.chunks).toBe(0);
      expect(receipt!.degraded_audio).toBe(true);
      expect(receipt!.degraded_audio_reason).toContain(
        'Refusing to send SENSOR_HUMOR_SOUNDBOARD_TOKEN over unencrypted http://',
      );
    });
  });

  describe('Environment helpers and status snapshot', () => {
    it('parses URL, token, flags, bounded timeout, and status snapshot cleanly', () => {
      expect(getSidecarUrl()).toBeUndefined();
      expect(getSidecarToken()).toBeUndefined();
      expect(isSidecarAmbientEnabled()).toBe(false);
      expect(isSidecarTwoChunkEnabled()).toBe(true);
      expect(getSidecarTimeoutMs()).toBe(12_000);
      expect(getSidecarStatusSnapshot()).toEqual({
        configured: false,
        token_set: false,
        ambient_subtext: false,
        two_chunk_streaming: true,
      });

      process.env.SENSOR_HUMOR_SOUNDBOARD_URL = '   ';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN = '  ';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS = '100';
      expect(getSidecarUrl()).toBeUndefined();
      expect(getSidecarToken()).toBeUndefined();
      expect(getSidecarTimeoutMs()).toBe(12_000);

      process.env.SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS = '60001';
      expect(getSidecarTimeoutMs()).toBe(12_000);

      process.env.SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS = 'not-a-number';
      expect(getSidecarTimeoutMs()).toBe(12_000);

      process.env.SENSOR_HUMOR_SOUNDBOARD_URL = '  http://127.0.0.1:11435/mcp  ';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN = '  tok-1  ';
      process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT = 'true';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK = 'false';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS = '750';
      expect(getSidecarUrl()).toBe('http://127.0.0.1:11435/mcp');
      expect(getSidecarToken()).toBe('tok-1');
      expect(isSidecarAmbientEnabled()).toBe(true);
      expect(isSidecarTwoChunkEnabled()).toBe(false);
      expect(getSidecarTimeoutMs()).toBe(750);
      expect(getSidecarStatusSnapshot()).toEqual({
        configured: true,
        url: 'http://127.0.0.1:11435/mcp',
        token_set: true,
        ambient_subtext: true,
        two_chunk_streaming: false,
      });
    });
  });

  describe('Token rotation caching & real Streamable HTTP invoker (b1377ad0)', () => {
    it('caches same-token clients, closes stale invoker on token rotation, and updates Bearer header', async () => {
      const server = await startLocalMcpSidecar((name, _args, idx) => ({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              audioPath: `/tmp/rot_${idx}.wav`,
              durationMs: 410,
              voiceUsed: 'bm_george',
              traceId: `trace-${name}-${idx}`,
            }),
          },
        ],
        isError: false,
      }));
      const closeSpy = vi.spyOn(Client.prototype, 'close');

      try {
        process.env.SENSOR_HUMOR_SOUNDBOARD_URL = server.baseUrl;
        process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN = 'token-alpha-1';
        process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK = 'false';

        const directive = makeSingleChunkDirective();

        // 1. Initial connection with token-alpha-1
        const r1 = await maybeSynthesizeViaSidecar(directive);
        expect(r1?.chunks).toBe(1);
        expect(r1?.audio_path).toBe('/tmp/rot_1.wav');
        expect(closeSpy).toHaveBeenCalledTimes(0);

        // 2. Second call with SAME token reuses cached client (no second initialize, no close)
        const r2 = await maybeSynthesizeViaSidecar(directive);
        expect(r2?.chunks).toBe(1);
        expect(r2?.audio_path).toBe('/tmp/rot_2.wav');
        expect(closeSpy).toHaveBeenCalledTimes(0);

        const initCallsBeforeRotate = server.requests.filter((r) => r.rpcMethod === 'initialize');
        expect(initCallsBeforeRotate).toHaveLength(1);
        expect(initCallsBeforeRotate[0]!.authorization).toBe('Bearer token-alpha-1');

        // 3. Rotate token -> must close old client and reconnect with Bearer token-beta-2
        process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN = 'token-beta-2';
        const r3 = await maybeSynthesizeViaSidecar(directive);
        expect(r3?.chunks).toBe(1);
        expect(r3?.audio_path).toBe('/tmp/rot_3.wav');
        expect(closeSpy).toHaveBeenCalledTimes(1);

        const initCallsAfterRotate = server.requests.filter((r) => r.rpcMethod === 'initialize');
        expect(initCallsAfterRotate).toHaveLength(2);
        expect(initCallsAfterRotate[1]!.authorization).toBe('Bearer token-beta-2');

        const toolCalls = server.requests.filter((r) => r.rpcMethod === 'tools/call');
        expect(toolCalls.map((c) => c.authorization)).toEqual([
          'Bearer token-alpha-1',
          'Bearer token-alpha-1',
          'Bearer token-beta-2',
        ]);

        // 4. Clear token ('noauth') + ambient subtext -> closes token-beta-2 client, sends
        //    voice_inner_monologue + voice_speak over real HTTP without Authorization
        delete process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN;
        process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT = 'true';
        const ambientDirective = makeTwoChunkDirective('Quietly verifying HTTP monologue serialization.');
        const r4 = await maybeSynthesizeViaSidecar(ambientDirective);
        expect(r4?.chunks).toBe(1);
        expect(r4?.subtext_emitted).toBe(true);
        expect(closeSpy).toHaveBeenCalledTimes(2);

        const monoCall = server.requests.find((r) => r.toolName === 'voice_inner_monologue');
        expect(monoCall?.authorization).toBeUndefined();
        expect(monoCall?.toolArgs).toEqual({
          text: 'Quietly verifying HTTP monologue serialization.',
          category: 'observation',
        });

        const finalToolCall = server.requests.filter((r) => r.rpcMethod === 'tools/call').at(-1);
        expect(finalToolCall?.authorization).toBeUndefined();
      } finally {
        await shutdownSidecarBridge();
        await server.close();
      }
    });

    it('handles non-JSON, non-object JSON, and empty content blocks from Streamable HTTP sidecar', async () => {
      let step = 0;
      const server = await startLocalMcpSidecar(() => {
        step += 1;
        if (step === 1) {
          return { content: [{ type: 'text', text: 'not-valid-json' }], isError: false };
        }
        if (step === 2) {
          return { content: [{ type: 'text', text: '[1,2,3]' }], isError: false };
        }
        if (step === 3) {
          return {
            content: [{ type: 'image', data: 'AA==', mimeType: 'image/png' }],
            isError: false,
          };
        }
        return { content: [], isError: false };
      });

      try {
        process.env.SENSOR_HUMOR_SOUNDBOARD_URL = server.baseUrl;
        process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK = 'false';
        const directive = makeSingleChunkDirective();

        const r1 = await maybeSynthesizeViaSidecar(directive);
        expect(r1?.chunks).toBe(1);
        expect(r1?.duration_ms).toBe(0);
        expect(r1?.audio_path).toBeUndefined();

        const r2 = await maybeSynthesizeViaSidecar(directive);
        expect(r2?.chunks).toBe(1);
        expect(r2?.duration_ms).toBe(0);

        const r3 = await maybeSynthesizeViaSidecar(directive);
        expect(r3?.chunks).toBe(1);
        expect(r3?.duration_ms).toBe(0);

        const r4 = await maybeSynthesizeViaSidecar(directive);
        expect(r4?.chunks).toBe(1);
        expect(r4?.duration_ms).toBe(0);
      } finally {
        await shutdownSidecarBridge();
        await server.close();
      }
    });

    it('shuts down cached bridge on unmocked chunk-2 isError while preserving chunk-1 metadata and reconnects next call', async () => {
      let speakCount = 0;
      const server = await startLocalMcpSidecar(() => {
        speakCount += 1;
        if (speakCount === 1) {
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  audioPath: '/tmp/live_chunk1.wav',
                  durationMs: 530,
                  voiceUsed: 'bm_george',
                  traceId: 'trace-live-1',
                }),
              },
            ],
            isError: false,
          };
        }
        if (speakCount === 2) {
          return {
            content: [{ type: 'text', text: JSON.stringify({ message: 'Chunk 2 synthesis crash' }) }],
            isError: true,
          };
        }
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                audioPath: `/tmp/live_recover_${speakCount}.wav`,
                durationMs: 300,
                voiceUsed: 'bm_george',
              }),
            },
          ],
          isError: false,
        };
      });
      const closeSpy = vi.spyOn(Client.prototype, 'close');

      try {
        process.env.SENSOR_HUMOR_SOUNDBOARD_URL = server.baseUrl;
        const directive = makeTwoChunkDirective();

        const partial = await maybeSynthesizeViaSidecar(directive);
        expect(partial).toBeDefined();
        expect(partial!.chunks).toBe(1);
        expect(partial!.audio_path).toBe('/tmp/live_chunk1.wav');
        expect(partial!.audio_paths).toEqual(['/tmp/live_chunk1.wav']);
        expect(partial!.duration_ms).toBe(530);
        expect(partial!.voice_used).toBe('bm_george');
        expect(partial!.trace_id).toBe('trace-live-1');
        expect(partial!.degraded_audio).toBe(true);
        expect(partial!.degraded_audio_reason).toBe('Chunk 2 synthesis crash');
        // Unmocked chunk-2 failure must have closed and evicted the cached bridge
        expect(closeSpy).toHaveBeenCalledTimes(1);

        // Subsequent call reconnects cleanly (second MCP initialize)
        const recovered = await maybeSynthesizeViaSidecar(directive);
        expect(recovered?.chunks).toBe(2);
        expect(recovered?.degraded_audio).toBeUndefined();
        const inits = server.requests.filter((r) => r.rpcMethod === 'initialize');
        expect(inits).toHaveLength(2);
      } finally {
        await shutdownSidecarBridge();
        await server.close();
      }
    });
  });

  describe('Offline maybeSynthesizeViaSidecar branches (8c06e95e & b1377ad0)', () => {
    it('returns undefined when autoSpeak is false even if sidecar is configured', async () => {
      let called = false;
      setSidecarInvokerForTests({
        async callTool() {
          called = true;
          return { payload: {}, isError: false };
        },
      });
      process.env.SENSOR_HUMOR_SOUNDBOARD_URL = 'http://127.0.0.1:11435/mcp';

      const res = await maybeSynthesizeViaSidecar(makeTwoChunkDirective(), false);
      expect(res).toBeUndefined();
      expect(called).toBe(false);
    });

    it('returns undefined when unconfigured and autoSpeak is omitted, and degraded receipt when autoSpeak is true', async () => {
      const directive = makeSingleChunkDirective();

      expect(await maybeSynthesizeViaSidecar(directive)).toBeUndefined();

      const degraded = await maybeSynthesizeViaSidecar(directive, true);
      expect(degraded).toEqual({
        duration_ms: 0,
        ttfa_ms: 0,
        chunks: 0,
        voice_used: directive.prosody.engineHints?.kokoro?.voice ?? 'unknown',
        degraded_audio: true,
        degraded_audio_reason: 'SENSOR_HUMOR_SOUNDBOARD_URL is not configured',
      });

      // Fallback voice_used -> 'unknown' when kokoro hint is absent
      const noHintDirective: ComedicVoiceDirective = {
        ...directive,
        prosody: {
          ...directive.prosody,
          engineHints: undefined,
        },
      };
      const degradedNoHint = await maybeSynthesizeViaSidecar(noHintDirective, true);
      expect(degradedNoHint?.voice_used).toBe('unknown');
    });

    it('handles single-chunk success (with and without audioPath) and single-chunk isError', async () => {
      const directive = makeSingleChunkDirective();

      // Single-chunk success with full payload
      setSidecarInvokerForTests({
        async callTool(name: SidecarToolName, args: SidecarToolArgs) {
          expect(name).toBe('voice_speak');
          expect('directive' in args).toBe(true);
          return {
            payload: {
              audioPath: '/tmp/single.wav',
              durationMs: 480,
              voiceUsed: 'bm_george',
              traceId: 'trace-single-1',
            },
            isError: false,
          };
        },
      });
      const ok = await maybeSynthesizeViaSidecar(directive);
      expect(ok).toMatchObject({
        audio_path: '/tmp/single.wav',
        audio_paths: ['/tmp/single.wav'],
        duration_ms: 480,
        chunks: 1,
        voice_used: 'bm_george',
        trace_id: 'trace-single-1',
      });
      expect(ok?.degraded_audio).toBeUndefined();

      // Single-chunk success with minimal payload (omits audio_path, audio_paths, trace_id)
      setSidecarInvokerForTests({
        async callTool() {
          return { payload: {}, isError: false };
        },
      });
      const minimal = await maybeSynthesizeViaSidecar(directive);
      expect(minimal?.chunks).toBe(1);
      expect(minimal?.duration_ms).toBe(0);
      expect(minimal?.audio_path).toBeUndefined();
      expect(minimal?.audio_paths).toBeUndefined();
      expect(minimal?.trace_id).toBeUndefined();

      // Single-chunk isError with code fallback and default message fallback
      setSidecarInvokerForTests({
        async callTool() {
          return { payload: { code: 'TTS_BUSY' }, isError: true };
        },
      });
      const errCode = await maybeSynthesizeViaSidecar(directive);
      expect(errCode?.chunks).toBe(0);
      expect(errCode?.duration_ms).toBe(0);
      expect(errCode?.degraded_audio).toBe(true);
      expect(errCode?.degraded_audio_reason).toBe('TTS_BUSY');

      setSidecarInvokerForTests({
        async callTool() {
          return { payload: {}, isError: true };
        },
      });
      const errDefault = await maybeSynthesizeViaSidecar(directive);
      expect(errDefault?.degraded_audio).toBe(true);
      expect(errDefault?.degraded_audio_reason).toBe('Sidecar synthesis failed');
    });

    it('handles chunk-1 isError without invoking chunk 2', async () => {
      const calls: string[] = [];
      setSidecarInvokerForTests({
        async callTool(name) {
          calls.push(name);
          return { payload: { message: 'Chunk 1 engine error' }, isError: true };
        },
      });

      const receipt = await maybeSynthesizeViaSidecar(makeTwoChunkDirective());
      expect(calls).toEqual(['voice_speak']);
      expect(receipt?.chunks).toBe(0);
      expect(receipt?.duration_ms).toBe(0);
      expect(receipt?.audio_path).toBeUndefined();
      expect(receipt?.degraded_audio).toBe(true);
      expect(receipt?.degraded_audio_reason).toBe('Chunk 1 engine error');
    });

    it('preserves chunk-1 metadata on chunk-2 isError (with and without audioPath) and chunk-2 throw', async () => {
      process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT = 'true';
      const directive = makeTwoChunkDirective('Quietly bracing for rollback.');

      // 1. Chunk-2 isError with chunk-1 audioPath + subtext_emitted
      let speakIdx = 0;
      const invokerIsError: SidecarInvoker = {
        async callTool(name) {
          if (name === 'voice_inner_monologue') {
            return { payload: { accepted: true }, isError: false };
          }
          speakIdx += 1;
          if (speakIdx === 1) {
            return {
              payload: {
                audioPath: '/tmp/c1_keep.wav',
                durationMs: 610,
                voiceUsed: 'bm_george',
                traceId: 'trace-c1-keep',
              },
              isError: false,
            };
          }
          return { payload: { code: 'CHUNK2_REJECTED' }, isError: true };
        },
      };
      setSidecarInvokerForTests(invokerIsError);

      const resIsError = await maybeSynthesizeViaSidecar(directive);
      expect(resIsError).toMatchObject({
        audio_path: '/tmp/c1_keep.wav',
        audio_paths: ['/tmp/c1_keep.wav'],
        duration_ms: 610,
        chunks: 1,
        voice_used: 'bm_george',
        trace_id: 'trace-c1-keep',
        subtext_emitted: true,
        degraded_audio: true,
        degraded_audio_reason: 'CHUNK2_REJECTED',
      });

      // 2. Chunk-2 isError when chunk-1 has NO audioPath -> omit audio_path & audio_paths
      delete process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT;
      speakIdx = 0;
      setSidecarInvokerForTests({
        async callTool() {
          speakIdx += 1;
          if (speakIdx === 1) {
            return { payload: { durationMs: 420, voiceUsed: 'bm_george' }, isError: false };
          }
          return { payload: {}, isError: true };
        },
      });

      const resNoPath = await maybeSynthesizeViaSidecar(directive);
      expect(resNoPath?.chunks).toBe(1);
      expect(resNoPath?.duration_ms).toBe(420);
      expect(resNoPath?.audio_path).toBeUndefined();
      expect(resNoPath?.audio_paths).toBeUndefined();
      expect(resNoPath?.degraded_audio).toBe(true);
      expect(resNoPath?.degraded_audio_reason).toBe('Sidecar chunk 2 failed');

      // 3. Chunk-2 throws Error (with debug logging enabled)
      process.env.SENSOR_HUMOR_DEBUG = 'true';
      const errLogSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      speakIdx = 0;
      setSidecarInvokerForTests({
        async callTool() {
          speakIdx += 1;
          if (speakIdx === 1) {
            return {
              payload: {
                audioPath: '/tmp/c1_throw.wav',
                durationMs: 515,
                voiceUsed: 'bm_george',
                traceId: 'trace-c1-throw',
              },
              isError: false,
            };
          }
          throw new Error('EPIPE broken sidecar stream');
        },
      });

      const resThrow = await maybeSynthesizeViaSidecar(directive);
      expect(resThrow).toMatchObject({
        audio_path: '/tmp/c1_throw.wav',
        audio_paths: ['/tmp/c1_throw.wav'],
        duration_ms: 515,
        chunks: 1,
        voice_used: 'bm_george',
        trace_id: 'trace-c1-throw',
        degraded_audio: true,
        degraded_audio_reason: 'EPIPE broken sidecar stream',
      });
      expect(errLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Sidecar chunk 2 skipped/degraded: EPIPE broken sidecar stream'),
      );
    });

    it('continues synthesis cleanly if ambient voice_inner_monologue throws or fails', async () => {
      process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT = 'true';
      process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK = 'false';

      setSidecarInvokerForTests({
        async callTool(name) {
          if (name === 'voice_inner_monologue') {
            throw new Error('monologue queue full');
          }
          return {
            payload: { audioPath: '/tmp/still_spoke.wav', durationMs: 390, voiceUsed: 'bm_george' },
            isError: false,
          };
        },
      });

      const receipt = await maybeSynthesizeViaSidecar(makeTwoChunkDirective('Covert panic.'));
      expect(receipt?.chunks).toBe(1);
      expect(receipt?.audio_path).toBe('/tmp/still_spoke.wav');
      expect(receipt?.subtext_emitted).toBeUndefined();
      expect(receipt?.degraded_audio).toBeUndefined();
    });

    it('expires withTimeout deterministically on single-chunk and preserves chunk-1 metadata on chunk-2 timeout', async () => {
      vi.useFakeTimers();
      process.env.SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS = '500';
      process.env.SENSOR_HUMOR_DEBUG = 'true';
      const errLogSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      // 1. Single-chunk timeout
      setSidecarInvokerForTests({
        async callTool() {
          return new Promise(() => {
            // intentionally never resolves
          });
        },
      });

      const singlePromise = maybeSynthesizeViaSidecar(makeSingleChunkDirective(), true);
      await vi.advanceTimersByTimeAsync(500);
      const singleReceipt = await singlePromise;
      expect(singleReceipt?.chunks).toBe(0);
      expect(singleReceipt?.duration_ms).toBe(0);
      expect(singleReceipt?.degraded_audio).toBe(true);
      expect(singleReceipt?.degraded_audio_reason).toBe('Sidecar synthesis timed out after 500ms');
      expect(errLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Sidecar synthesis skipped/degraded: Sidecar synthesis timed out after 500ms'),
      );

      // 2. Chunk-1 completes at 120ms, chunk-2 hangs and times out at +500ms -> preserves chunk-1 metadata + ttfa_ms
      let speakIdx = 0;
      setSidecarInvokerForTests({
        async callTool() {
          speakIdx += 1;
          if (speakIdx === 1) {
            return new Promise((resolve) => {
              setTimeout(
                () =>
                  resolve({
                    payload: {
                      audioPath: '/tmp/chunk1_before_timeout.wav',
                      durationMs: 640,
                      voiceUsed: 'bm_george',
                      traceId: 'trace-timeout-c1',
                    },
                    isError: false,
                  }),
                120,
              );
            });
          }
          return new Promise(() => {
            // chunk 2 hangs forever
          });
        },
      });

      const twoChunkPromise = maybeSynthesizeViaSidecar(makeTwoChunkDirective(), true);
      await vi.advanceTimersByTimeAsync(120);
      await vi.advanceTimersByTimeAsync(500);
      const twoChunkReceipt = await twoChunkPromise;

      expect(twoChunkReceipt).toMatchObject({
        audio_path: '/tmp/chunk1_before_timeout.wav',
        audio_paths: ['/tmp/chunk1_before_timeout.wav'],
        duration_ms: 640,
        ttfa_ms: 120,
        chunks: 1,
        voice_used: 'bm_george',
        trace_id: 'trace-timeout-c1',
        degraded_audio: true,
        degraded_audio_reason: 'Sidecar synthesis timed out after 500ms',
      });
    });
  });
});
