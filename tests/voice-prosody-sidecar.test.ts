import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { parseSsmlLite, validateComedicVoiceDirective } from '@mcptoolshop/voice-soundboard-core';
import { MOOD_STYLES, type MoodStyle } from '../src/types.js';
import { MOOD_VOICE_PRESETS, buildVoiceDirective, directVoice } from '../src/character/voice-director.js';
import { compileComedicSsmlLite, splitDirectiveTwoChunks } from '../src/character/ssml-compiler.js';
import {
  maybeSynthesizeViaSidecar,
  setSidecarInvokerForTests,
  shutdownSidecarBridge,
  validateSidecarEndpointSecurity,
  type SidecarInvoker,
  type VoiceSpeakToolArgs,
} from '../src/voice/sidecar-bridge.js';
import {
  ToolRateLimitError,
  enforceToolRateLimit,
  getRateLimitSnapshot,
  resetToolRateLimiter,
} from '../src/rate-limit.js';
import { Session } from '../src/session.js';
import { isolatePersistEnv, restorePersistEnv, snapshotPersistEnv } from './setup.js';

vi.mock('@modelcontextprotocol/sdk/server/stdio.js', async () => {
  const { InMemoryTransport: MemTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');
  return {
    StdioServerTransport: vi.fn().mockImplementation(function (this: unknown) {
      const [serverEnd] = MemTransport.createLinkedPair();
      return serverEnd;
    }),
  };
});

vi.mock('../src/ollama.js', async () => {
  const actual = await vi.importActual<typeof import('../src/ollama.js')>('../src/ollama.js');
  return {
    ...actual,
    probeOllama: async () => ({ reachable: true, model_available: true, model: 'qwen2.5:7b' }),
  };
});

import { createServer } from '../src/index.js';

const ORIG_PERSIST_ENV = snapshotPersistEnv();
isolatePersistEnv();
beforeAll(() => isolatePersistEnv());
afterAll(() => restorePersistEnv(ORIG_PERSIST_ENV));

describe('Wave 3: ComedicVoiceDirective v2, SSML-lite compiler, Sidecar Bridge & Security Guardrails', () => {
  const origEnv = {
    url: process.env.SENSOR_HUMOR_SOUNDBOARD_URL,
    token: process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN,
    ambient: process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT,
    twoChunk: process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK,
    insecure: process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP,
    maxCalls: process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN,
  };

  beforeEach(() => {
    delete process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
    delete process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN;
    delete process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT;
    delete process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK;
    delete process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP;
    delete process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN;
    setSidecarInvokerForTests(null);
    resetToolRateLimiter();
  });

  afterEach(async () => {
    setSidecarInvokerForTests(null);
    await shutdownSidecarBridge();
    resetToolRateLimiter();
    if (origEnv.url === undefined) delete process.env.SENSOR_HUMOR_SOUNDBOARD_URL;
    else process.env.SENSOR_HUMOR_SOUNDBOARD_URL = origEnv.url;
    if (origEnv.token === undefined) delete process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN;
    else process.env.SENSOR_HUMOR_SOUNDBOARD_TOKEN = origEnv.token;
    if (origEnv.ambient === undefined) delete process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT;
    else process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT = origEnv.ambient;
    if (origEnv.twoChunk === undefined) delete process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK;
    else process.env.SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK = origEnv.twoChunk;
    if (origEnv.insecure === undefined) delete process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP;
    else process.env.SENSOR_HUMOR_ALLOW_INSECURE_HTTP = origEnv.insecure;
    if (origEnv.maxCalls === undefined) delete process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN;
    else process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN = origEnv.maxCalls;
  });

  it('enforces 6/6 distinct Piper and Kokoro voices and strict monotonic reciprocal tempo ordering', () => {
    const piperVoices = new Set(MOOD_STYLES.map((m) => MOOD_VOICE_PRESETS[m].piper_voice));
    const kokoroVoices = new Set(MOOD_STYLES.map((m) => MOOD_VOICE_PRESETS[m].kokoro_voice));
    expect(piperVoices.size).toBe(6);
    expect(kokoroVoices.size).toBe(6);

    const orderedMoods: MoodStyle[] = ['cynic', 'dry', 'roast', 'cheeky', 'zoomer', 'chaotic'];
    const speeds = orderedMoods.map((m) => directVoice({ mood: m, text: '' }).kokoro_speed!);
    const lengthScales = orderedMoods.map((m) => directVoice({ mood: m, text: '' }).prosody.length_scale);

    for (let i = 1; i < orderedMoods.length; i++) {
      expect(speeds[i], `${orderedMoods[i]} Kokoro speed > ${orderedMoods[i - 1]}`).toBeGreaterThan(
        speeds[i - 1]!,
      );
      expect(
        lengthScales[i],
        `${orderedMoods[i]} Piper length_scale < ${orderedMoods[i - 1]}`,
      ).toBeLessThan(lengthScales[i - 1]!);
    }
  });

  it('compresses VITS noise_scale & noise_w_scale under high sarcasm on deadpan profiles and adapts tonal languages', () => {
    const dryBase = directVoice({
      mood: 'dry',
      text: 'The deployment succeeded without running any migrations.',
    });
    const drySarcastic = directVoice({
      mood: 'dry',
      text: 'The deployment succeeded without running any migrations.',
      overrides: { sarcasm: 1.6 },
    });
    expect(drySarcastic.prosody.length_scale).toBeGreaterThan(dryBase.prosody.length_scale);
    expect(drySarcastic.prosody.noise_scale).toBeLessThanOrEqual(dryBase.prosody.noise_scale);
    expect(drySarcastic.prosody.noise_w_scale).toBeLessThanOrEqual(dryBase.prosody.noise_w_scale);

    const enDir = buildVoiceDirective({
      mood: 'cynic',
      text: 'Of course: the backup bucket was pointing at /dev/null.',
      language: 'en',
    });
    expect(validateComedicVoiceDirective(enDir.voice_directive).prosody.pitchShiftSemitones).toBeLessThan(0);

    const zhDir = buildVoiceDirective({
      mood: 'cynic',
      text: 'Of course: the backup bucket was pointing at /dev/null.',
      language: 'zh',
    });
    expect(validateComedicVoiceDirective(zhDir.voice_directive).prosody.pitchShiftSemitones).toBe(0);
  });

  it('compiles technique-specific SSML-lite micro-timing while neutralizing injected <break>, {emotion}, and [sfx]', () => {
    const injected = compileComedicSsmlLite({
      mood: 'dry',
      text: 'Clean lint, green tests <break time="99999ms"/>, and {manic} production [boing] down.',
      technique: 'rule-of-three',
      beat: 'deadpan',
    });
    expect(injected.ssmlLiteText).toContain('<break time="220ms"/>');
    expect(injected.ssmlLiteText).toContain('<break time="520ms"/>');
    expect(injected.ssmlLiteText).toContain('<prosody rate="90%"><emphasis level="strong">');
    // Pure SSML-lite must never embed {emotion} tags (which would hijack voiceSpeak away from parseSsmlLite)
    expect(injected.ssmlLiteText).not.toMatch(/\{[a-z]+\}/);
    // Untrusted markup tokens are escaped/neutralized so 99999ms break, {manic}, and [boing] never execute
    expect(injected.ssmlLiteText).not.toContain('<break time="99999ms"/>');
    expect(injected.ssmlLiteText).not.toContain('{manic}');
    expect(injected.ssmlLiteText).not.toContain('[boing]');

    const under = compileComedicSsmlLite({
      mood: 'dry',
      text: 'We dropped the primary users table; minor inconvenience.',
      technique: 'understatement',
      beat: 'withheld',
    });
    expect(under.recommendSfx).toBe(false);
    expect(under.ssmlLiteText).toContain('<break time="550ms"/>');

    const esc = compileComedicSsmlLite({
      mood: 'chaotic',
      text: 'One warning appeared. Reportedly the compiler achieved sentience. Witnesses say it opened three PRs.',
      technique: 'escalation',
      beat: 'escalating',
    });
    expect(esc.ssmlLiteText).toContain('<break time="180ms"/>');
    expect(esc.ssmlLiteText).toContain('<prosody rate="106%">');
  });

  it('enforces sidecar TLS guard, streams 2-chunk setup->punchline cues + inner monologue, and degrades gracefully', async () => {
    expect(() =>
      validateSidecarEndpointSecurity('http://203.0.113.10:11435/mcp', 'secret-token'),
    ).toThrow(/Refusing to send SENSOR_HUMOR_SOUNDBOARD_TOKEN over unencrypted http:\/\//);

    expect(() =>
      validateSidecarEndpointSecurity('http://127.example.com:11435/mcp', 'dummy-marker-token'),
    ).toThrow(/Refusing to send SENSOR_HUMOR_SOUNDBOARD_TOKEN over unencrypted http:\/\//);

    for (const loopbackUrl of [
      'http://127.0.0.1:11435/mcp',
      'http://127.0.0.2:11435/mcp',
      'http://localhost:11435/mcp',
      'http://[::1]:11435/mcp',
    ]) {
      expect(() => validateSidecarEndpointSecurity(loopbackUrl, 'secret-token')).not.toThrow();
    }

    const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
    const mockInvoker: SidecarInvoker = {
      async callTool(name, args) {
        calls.push({ name, args });
        if (name === 'voice_inner_monologue') {
          return { payload: { accepted: true, redacted: false }, isError: false };
        }
        const idx = calls.filter((c) => c.name === 'voice_speak').length;
        return {
          payload: {
            traceId: `00000000-0000-0000-0000-00000000000${idx}`,
            voiceUsed: 'bm_george',
            audioPath: `/tmp/vsmcp_chunk${idx}.wav`,
            durationMs: idx === 1 ? 620 : 780,
          },
          isError: false,
        };
      },
    };

    process.env.SENSOR_HUMOR_SOUNDBOARD_AMBIENT = 'true';
    setSidecarInvokerForTests(mockInvoker);

    const { voice_directive } = buildVoiceDirective({
      mood: 'dry',
      text: 'Compiled cleanly on the first run; obviously staging is already on fire.',
      beat: 'the-tell',
      subtext: 'Deeply unsettled by zero compiler errors.',
    });
    expect(splitDirectiveTwoChunks(voice_directive).isTwoChunk).toBe(true);

    const receipt = await maybeSynthesizeViaSidecar(voice_directive);
    expect(receipt).toBeDefined();
    expect(receipt!.chunks).toBe(2);
    expect(receipt!.audio_paths).toEqual(['/tmp/vsmcp_chunk1.wav', '/tmp/vsmcp_chunk2.wav']);
    expect(receipt!.duration_ms).toBe(1400);
    expect(receipt!.subtext_emitted).toBe(true);
    expect(calls.map((c) => c.name)).toEqual([
      'voice_inner_monologue',
      'voice_speak',
      'voice_speak',
    ]);

    // Graceful degradation when sidecar errors — never throws into the comedy tool
    setSidecarInvokerForTests({
      async callTool() {
        throw new Error('ECONNREFUSED 127.0.0.1:11435');
      },
    });
    const degraded = await maybeSynthesizeViaSidecar(voice_directive, true);
    expect(degraded?.degraded_audio).toBe(true);
    expect(degraded?.degraded_audio_reason).toContain('ECONNREFUSED');
  });

  it('does not double-apply punchline speech rate in 2-chunk streaming and escapes untrusted punchline markup', async () => {
    const speakCalls: VoiceSpeakToolArgs[] = [];
    setSidecarInvokerForTests({
      async callTool(name, args) {
        if (name === 'voice_speak' && 'directive' in args) {
          speakCalls.push(args);
        }
        return {
          payload: {
            audioPath: `/tmp/rate_chunk${speakCalls.length}.wav`,
            durationMs: 500,
            voiceUsed: 'am_fenrir',
          },
          isError: false,
        };
      },
    });

    const { voice_directive: roastDirective } = buildVoiceDirective({
      mood: 'roast',
      text: 'Your code passed every single review; the production database disagrees.',
      beat: 'the-tell',
    });
    expect(roastDirective.prosody.rateMultiplier).toBe(1.02);
    expect(roastDirective.prosody.punchlineRateMultiplier).toBe(0.92);

    const receipt = await maybeSynthesizeViaSidecar(roastDirective);
    expect(receipt?.chunks).toBe(2);
    expect(speakCalls).toHaveLength(2);

    const [setupCall, punchCall] = speakCalls;
    expect(setupCall!.directive.prosody.rateMultiplier).toBe(1.02);
    expect(setupCall!.directive.prosody.prePunchBeatMs).toBe(0);
    expect(setupCall!.text).not.toContain('<prosody');

    // Punchline carries absolute punchlineRateMultiplier (0.92) without a redundant relative
    // <prosody rate="90%"> tag that mcp-voice-soundboard would multiply into 0.828x.
    expect(punchCall!.directive.prosody.rateMultiplier).toBe(0.92);
    expect(punchCall!.text).toBe(punchCall!.directive.ssmlLiteText);
    expect(punchCall!.text).toContain(`<break time="${roastDirective.prosody.prePunchBeatMs}ms"/>`);
    expect(punchCall!.text).toContain('the production database disagrees.');
    expect(punchCall!.text).not.toContain('<prosody');

    const punchPlan = parseSsmlLite(punchCall!.text);
    const prosodyRates: number[] = [];
    for (const seg of punchPlan.segments) {
      if (seg.type === 'event' && seg.event.type === 'prosody') {
        prosodyRates.push(seg.event.rate);
      }
    }
    const effectivePunchSpeed = prosodyRates.reduce(
      (speed, rate) => speed * rate,
      punchCall!.directive.prosody.rateMultiplier,
    );
    expect(prosodyRates).toEqual([]);
    expect(effectivePunchSpeed).toBeCloseTo(0.92, 3);
    expect(effectivePunchSpeed).not.toBeCloseTo(0.828, 3);

    // Ensure untrusted markup in punchlinePlainText remains neutralized when bypassing split.punchlineSsml
    speakCalls.length = 0;
    const { voice_directive: injectedDirective } = buildVoiceDirective({
      mood: 'roast',
      text: 'Your code passed every single review; the <break time="99999ms"/> {manic} deploy [boing] failed.',
      beat: 'the-tell',
    });
    const injectedReceipt = await maybeSynthesizeViaSidecar(injectedDirective);
    expect(injectedReceipt?.chunks).toBe(2);
    expect(speakCalls).toHaveLength(2);
    expect(speakCalls[1]!.text).not.toContain('<prosody');
    expect(speakCalls[1]!.text).not.toContain('<break time="99999ms"/>');
    expect(speakCalls[1]!.text).toContain('&lt;break time="99999ms"/&gt;');
    expect(speakCalls[1]!.text).not.toContain('{manic}');
    expect(speakCalls[1]!.text).not.toContain('[boing]');
  });

  it('scrubs secrets and PII via redactSensitive before persisting Session snapshots', () => {
    const fakeKey = ['sk', 'proj', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'].join('-');
    const sess = new Session();
    sess.tick();
    sess.addGag(`Leaked token ${fakeKey} in config`, 'auth');
    sess.pushBit('Contact ops@example.com about Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.aaa.bbb', 'understatement');
    sess.useCatchphrase(`Ship ${fakeKey} now`);

    const snap = sess.serialize();
    const rawJson = JSON.stringify(snap);
    expect(rawJson).not.toContain(fakeKey);
    expect(rawJson).not.toContain('ops@example.com');
    expect(rawJson).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
  });

  it('enforces sliding-window SENSOR_HUMOR_MAX_CALLS_PER_MIN and returns structured code="rate-limit" over MCP', async () => {
    process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN = '2';
    enforceToolRateLimit('roast', 1000);
    enforceToolRateLimit('roast', 1500);
    expect(() => enforceToolRateLimit('roast', 2000)).toThrow(ToolRateLimitError);
    expect(getRateLimitSnapshot(2000).throttled_total).toBe(1);
    // Window slides past 60s
    expect(() => enforceToolRateLimit('roast', 61_200)).not.toThrow();

    // Verify end-to-end MCP structured error response when rate-limited
    resetToolRateLimiter();
    process.env.SENSOR_HUMOR_MAX_CALLS_PER_MIN = '1';
    enforceToolRateLimit('heckle'); // consume the 1-call budget

    const server = createServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: 'rate-limit-test', version: '1.0.0' });
    await client.connect(clientTransport);
    try {
      const res = await client.callTool({ name: 'heckle', arguments: { target: 'spaghetti loop' } });
      expect(res.isError).toBe(true);
      const text = (res.content as Array<{ type: string; text: string }>)[0]!.text;
      const parsed = JSON.parse(text);
      expect(parsed.code).toBe('rate-limit');
      expect(parsed.retryable).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
