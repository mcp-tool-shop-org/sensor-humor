import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import {
  DEFAULT_COLAB_GPU,
  DEFAULT_COLAB_MODEL,
  getColabGpuChain,
  getColabStatusSnapshot,
  parseColabUsage,
  resetColabStateForTest,
  scrubColabSecrets,
  sessionExistsInList,
  setColabExecutorForTest,
  shutdownColabIfOwned,
  type ColabExecResult,
} from '../src/providers/colab.js';
import {
  generateComedy,
  getModel,
  getProvider,
  probeOllama,
  resetOllamaStats,
} from '../src/ollama.js';

const TestSchema = z.object({
  line: z.string(),
});
type TestOut = z.infer<typeof TestSchema>;
const TEST_JSON_SCHEMA = {
  type: 'object',
  properties: { line: { type: 'string' } },
  required: ['line'],
};

function respondWithSentinel(stdin: string | undefined, obj: unknown): string {
  const s = stdin?.match(/__CC_START_[0-9a-f]+__/);
  const e = stdin?.match(/__CC_END_[0-9a-f]+__/);
  if (!s || !e) throw new Error('Expected @mcptoolshop/colab-compute sentinel markers');
  return `[colab] Notice: CLI up to date\n${s[0]}${JSON.stringify(obj)}${e[0]}\n`;
}

function decodePayload(stdin: string | undefined): Record<string, unknown> {
  const m = stdin?.match(/b64decode\("([A-Za-z0-9+/=]+)"\)/);
  if (!m?.[1]) return {};
  return JSON.parse(Buffer.from(m[1], 'base64').toString('utf8')) as Record<string, unknown>;
}

describe('Colab Compute Units provider (@mcptoolshop/colab-compute)', () => {
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    'SENSOR_HUMOR_PROVIDER',
    'SENSOR_HUMOR_MODEL',
    'SENSOR_HUMOR_COLAB_GPU',
    'SENSOR_HUMOR_COLAB_HIGH_MEM',
    'SENSOR_HUMOR_COLAB_SESSION',
    'SENSOR_HUMOR_COLAB_AUTO_START',
    'SENSOR_HUMOR_COLAB_STOP_ON_EXIT',
    'SENSOR_HUMOR_COLAB_MIN_BALANCE',
    'SENSOR_HUMOR_COLAB_MAX_RATE',
    'SENSOR_HUMOR_COLAB_CAP_CU',
    'SENSOR_HUMOR_COLAB_WALL_MS',
    'SENSOR_HUMOR_MAX_RETRIES',
  ];

  beforeEach(() => {
    for (const k of envKeys) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    resetColabStateForTest();
    resetOllamaStats();
  });

  afterEach(() => {
    setColabExecutorForTest(null);
    resetColabStateForTest();
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    vi.restoreAllMocks();
  });

  it('parses colab usage, session tables, and scrubs colab-runtime-proxy-token JWTs', () => {
    const usage = parseColabUsage(
      'Current balance: 184.50 compute units\nUsage rate: 1.54/hr\nActive assignments: 1\n',
    );
    expect(usage).toEqual({
      balance_cu: 184.5,
      rate_cu_per_hr: 1.54,
      active_assignments: 1,
    });

    const table = 'NAME           HARDWARE  SHAPE     STATUS\nsensor-humor   L4        Standard  IDLE\n';
    expect(sessionExistsInList(table, 'sensor-humor')).toBe(true);
    expect(sessionExistsInList(table, 'other-vm')).toBe(false);

    const dirtyUrl =
      'Upload failed: https://gpu.colab.google.com/upload?colab-runtime-proxy-token=eyJhbGciOi.secret.sig&foo=1';
    const scrubbed = scrubColabSecrets(dirtyUrl);
    expect(scrubbed).not.toContain('eyJhbGciOi');
    expect(scrubbed).toContain('colab-runtime-proxy-token=[REDACTED]');
  });

  it('auto-provisions a T4 Colab VM by default, bootstraps warm Ollama once, generates comedy, and stops owned VM on shutdown', async () => {
    process.env.SENSOR_HUMOR_PROVIDER = 'colab';
    process.env.SENSOR_HUMOR_COLAB_CAP_CU = '4.0';
    expect(getProvider()).toBe('colab');
    expect(getModel()).toBe(DEFAULT_COLAB_MODEL);
    expect(DEFAULT_COLAB_GPU).toBe('T4');

    const calls: Array<{ args: string[]; stdin?: string }> = [];
    let activeSessions = '';

    setColabExecutorForTest(async (args, opts): Promise<ColabExecResult> => {
      calls.push({ args, stdin: opts?.stdin });
      if (args[0] === 'sessions') {
        return { code: 0, stdout: activeSessions, stderr: '' };
      }
      if (args[0] === 'usage') {
        return {
          code: 0,
          stdout: 'Current balance: 92.4 compute units\nUsage rate: 0.00/hr\nActive assignments: 0\n',
          stderr: '',
        };
      }
      if (args[0] === 'new') {
        activeSessions = 'sensor-humor  T4  Standard  IDLE\n';
        return { code: 0, stdout: 'Allocated T4 session sensor-humor', stderr: '' };
      }
      if (args[0] === 'exec') {
        const payload = decodePayload(opts?.stdin);
        if (!('path' in payload)) {
          return {
            code: 0,
            stdout: respondWithSentinel(opts?.stdin, { ok: true, model: 'qwen2.5:14b', pulled: false }),
            stderr: '',
          };
        }
        return {
          code: 0,
          stdout: respondWithSentinel(opts?.stdin, {
            status: 200,
            body: {
              model: 'qwen2.5:14b',
              message: { content: '{"line":"Burning CUs so you do not burn brain cells."}' },
              prompt_eval_count: 30,
              eval_count: 11,
            },
          }),
          stderr: '',
        };
      }
      if (args[0] === 'stop') {
        activeSessions = '';
        return { code: 0, stdout: 'Stopped', stderr: '' };
      }
      return { code: 1, stdout: '', stderr: 'unexpected command' };
    });

    const r1 = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u1', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(r1.fallback_reason).toBeUndefined();
    expect(r1.data.line).toBe('Burning CUs so you do not burn brain cells.');

    const r2 = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u2', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(r2.data.line).toBe('Burning CUs so you do not burn brain cells.');

    const newCalls = calls.filter((c) => c.args[0] === 'new');
    expect(newCalls).toHaveLength(1);
    expect(newCalls[0].args).toEqual(['new', '-s', 'sensor-humor', '--gpu', 'T4']);

    const execCalls = calls.filter((c) => c.args[0] === 'exec');
    expect(execCalls).toHaveLength(3);

    const snap = getColabStatusSnapshot();
    expect(snap.owned_by_process).toBe(true);
    expect(snap.active_gpu).toBe('T4');
    expect(snap.cap_cu).toBe(4.0);

    const stopped = await shutdownColabIfOwned();
    expect(stopped).toBe(true);
    expect(calls.some((c) => c.args[0] === 'stop' && c.args[2] === 'sensor-humor')).toBe(true);
  });

  it('refuses to allocate a GPU VM when Compute Unit balance is below SENSOR_HUMOR_COLAB_MIN_BALANCE', async () => {
    process.env.SENSOR_HUMOR_PROVIDER = 'colab';
    process.env.SENSOR_HUMOR_COLAB_MIN_BALANCE = '10';
    process.env.SENSOR_HUMOR_MAX_RETRIES = '0';

    const calls: string[][] = [];
    setColabExecutorForTest(async (args): Promise<ColabExecResult> => {
      calls.push(args);
      if (args[0] === 'sessions') return { code: 0, stdout: '', stderr: '' };
      if (args[0] === 'usage') {
        return {
          code: 0,
          stdout: 'Current balance: 3.2 compute units\nUsage rate: 0.00/hr\nActive assignments: 0\n',
          stderr: '',
        };
      }
      return { code: 0, stdout: '', stderr: '' };
    });

    const probe = await probeOllama(1000);
    expect(probe.reachable).toBe(true);
    expect(probe.model_available).toBe(false);

    const res = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(res.fallback_reason).toBe('rate-limit');
    expect(calls.some((a) => a[0] === 'new')).toBe(false);
  });

  it('attaches to a pre-existing user Colab session without taking ownership (shutdown will NOT stop it)', async () => {
    process.env.SENSOR_HUMOR_PROVIDER = 'colab';

    const calls: string[][] = [];
    setColabExecutorForTest(async (args, opts): Promise<ColabExecResult> => {
      calls.push(args);
      if (args[0] === 'sessions') {
        return { code: 0, stdout: 'sensor-humor  A100  Standard  IDLE\n', stderr: '' };
      }
      if (args[0] === 'exec') {
        const payload = decodePayload(opts?.stdin);
        if (!('path' in payload)) {
          return {
            code: 0,
            stdout: respondWithSentinel(opts?.stdin, { ok: true, model: 'qwen2.5:14b' }),
            stderr: '',
          };
        }
        return {
          code: 0,
          stdout: respondWithSentinel(opts?.stdin, {
            status: 200,
            body: {
              model: 'qwen2.5:14b',
              message: { content: '{"line":"Pre-existing A100."}' },
            },
          }),
          stderr: '',
        };
      }
      return { code: 0, stdout: '', stderr: '' };
    });

    const res = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(res.data.line).toBe('Pre-existing A100.');
    expect(getColabStatusSnapshot().owned_by_process).toBe(false);
    expect(await shutdownColabIfOwned()).toBe(false);
    expect(calls.some((a) => a[0] === 'stop')).toBe(false);
  });

  it('falls back cleanly along GPU chain (L4 -> T4) on 503 capacity error and guards --high-mem for Standard-only GPUs', async () => {
    process.env.SENSOR_HUMOR_PROVIDER = 'colab';
    process.env.SENSOR_HUMOR_COLAB_GPU = 'L4,T4';
    process.env.SENSOR_HUMOR_COLAB_HIGH_MEM = 'true';
    expect(getColabGpuChain()).toEqual(['L4', 'T4']);

    const newInvocations: string[][] = [];
    setColabExecutorForTest(async (args, opts): Promise<ColabExecResult> => {
      if (args[0] === 'sessions') return { code: 0, stdout: '', stderr: '' };
      if (args[0] === 'usage') {
        return {
          code: 0,
          stdout: 'Current balance: 50.0 compute units\nUsage rate: 0.00/hr\nActive assignments: 0\n',
          stderr: '',
        };
      }
      if (args[0] === 'new') {
        newInvocations.push(args);
        if (args.includes('L4')) {
          return { code: 1, stdout: '', stderr: 'HTTP 503 Service Unavailable: L4 capacity exhausted' };
        }
        return { code: 0, stdout: 'Allocated T4 session sensor-humor', stderr: '' };
      }
      if (args[0] === 'exec') {
        const payload = decodePayload(opts?.stdin);
        if (!('path' in payload)) {
          return {
            code: 0,
            stdout: respondWithSentinel(opts?.stdin, { ok: true, model: 'qwen2.5:14b' }),
            stderr: '',
          };
        }
        return {
          code: 0,
          stdout: respondWithSentinel(opts?.stdin, {
            status: 200,
            body: {
              model: 'qwen2.5:14b',
              message: { content: '{"line":"T4 rescued the punchline."}' },
            },
          }),
          stderr: '',
        };
      }
      return { code: 0, stdout: '', stderr: '' };
    });

    const res = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(res.data.line).toBe('T4 rescued the punchline.');
    expect(newInvocations).toEqual([
      ['new', '-s', 'sensor-humor', '--gpu', 'L4'],
      ['new', '-s', 'sensor-humor', '--gpu', 'T4', '--high-mem'],
    ]);
    expect(getColabStatusSnapshot().active_gpu).toBe('T4');
  });

  it('parses SENSOR_HUMOR_COLAB_GPU=auto into T4-first fallback chain without falling back on auth errors', async () => {
    process.env.SENSOR_HUMOR_PROVIDER = 'colab';
    process.env.SENSOR_HUMOR_COLAB_GPU = 'auto';
    process.env.SENSOR_HUMOR_MAX_RETRIES = '0';
    expect(getColabGpuChain()).toEqual(['T4', 'L4']);

    const newInvocations: string[][] = [];
    setColabExecutorForTest(async (args): Promise<ColabExecResult> => {
      if (args[0] === 'sessions') return { code: 0, stdout: '', stderr: '' };
      if (args[0] === 'usage') {
        return {
          code: 0,
          stdout: 'Current balance: 50.0 compute units\nUsage rate: 0.00/hr\nActive assignments: 0\n',
          stderr: '',
        };
      }
      if (args[0] === 'new') {
        newInvocations.push(args);
        return { code: 1, stdout: '', stderr: 'HTTP 401 Unauthenticated: run colab login' };
      }
      return { code: 0, stdout: '', stderr: '' };
    });

    const res = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(res.fallback_reason).toBe('auth');
    expect(newInvocations).toHaveLength(1);
    expect(newInvocations[0]).toEqual(['new', '-s', 'sensor-humor', '--gpu', 'T4']);
  });
});
