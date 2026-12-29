import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MOODS } from '../src/dataset/eval/judge.js';

const mockList = vi.fn();
const mockGenerate = vi.fn();

interface CapturedClientConfig {
  host?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}

const clientConfigs: CapturedClientConfig[] = [];

// Regular `function` (not arrow) so `new Ollama(...)` is constructable under Vitest 4.
vi.mock('ollama', () => ({
  Ollama: vi.fn().mockImplementation(function (this: unknown, config?: CapturedClientConfig) {
    clientConfigs.push(config ?? {});
    return {
      list: mockList,
      generate: mockGenerate,
    };
  }),
}));

const { probeJudgeModels, ollamaJudge } = await import('../src/dataset/eval/ollama-judge.js');

describe('ollama-judge — probeJudgeModels & ollamaJudge (offline)', () => {
  const origHost = process.env.OLLAMA_HOST;
  const origApiKey = process.env.OLLAMA_API_KEY;
  const origTimeout = process.env.SENSOR_HUMOR_TIMEOUT_MS;

  beforeEach(() => {
    mockList.mockReset();
    mockGenerate.mockReset();
    clientConfigs.length = 0;
    delete process.env.OLLAMA_HOST;
    delete process.env.OLLAMA_API_KEY;
    delete process.env.SENSOR_HUMOR_TIMEOUT_MS;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (origHost === undefined) delete process.env.OLLAMA_HOST;
    else process.env.OLLAMA_HOST = origHost;
    if (origApiKey === undefined) delete process.env.OLLAMA_API_KEY;
    else process.env.OLLAMA_API_KEY = origApiKey;
    if (origTimeout === undefined) delete process.env.SENSOR_HUMOR_TIMEOUT_MS;
    else process.env.SENSOR_HUMOR_TIMEOUT_MS = origTimeout;
  });

  describe('probeJudgeModels', () => {
    it('reports reachable=true with available and missing models across exact, :latest, and tag-prefix matches', async () => {
      mockList.mockResolvedValueOnce({
        models: [
          { name: 'mistral-small:24b' },
          { model: 'gemma4:latest' },
          { name: 'llama3:70b' },
          { name: 'phi40:1b' },
          {},
        ],
      });

      const res = await probeJudgeModels([
        'mistral-small:24b',
        'gemma4',
        'llama3',
        'phi4',
        'deepseek-r1:32b',
      ]);

      expect(res).toEqual({
        reachable: true,
        host: 'http://127.0.0.1:11434',
        available: ['mistral-small:24b', 'gemma4', 'llama3'],
        missing: ['phi4', 'deepseek-r1:32b'],
      });
      expect(clientConfigs).toHaveLength(1);
      expect(clientConfigs[0]?.host).toBe('http://127.0.0.1:11434');
      expect(clientConfigs[0]?.headers).toBeUndefined();
    });

    it('handles an empty or missing models array cleanly and forwards OLLAMA_HOST + OLLAMA_API_KEY', async () => {
      process.env.OLLAMA_HOST = 'https://ollama.example.test';
      process.env.OLLAMA_API_KEY = 'test-judge-token';
      mockList.mockResolvedValueOnce({});

      const res = await probeJudgeModels(['mistral-small:24b']);
      expect(res).toEqual({
        reachable: true,
        host: 'https://ollama.example.test',
        available: [],
        missing: ['mistral-small:24b'],
      });
      expect(clientConfigs[0]?.host).toBe('https://ollama.example.test');
      expect(clientConfigs[0]?.headers).toEqual({ Authorization: 'Bearer test-judge-token' });
    });

    it('reports reachable=false with Error and non-Error connection failure reasons', async () => {
      mockList.mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:11434'));

      const connErr = await probeJudgeModels(['mistral-small:24b', 'gemma4:31b']);
      expect(connErr).toEqual({
        reachable: false,
        host: 'http://127.0.0.1:11434',
        available: [],
        missing: ['mistral-small:24b', 'gemma4:31b'],
        reason: 'connect ECONNREFUSED 127.0.0.1:11434',
      });

      mockList.mockRejectedValueOnce('socket hang up');
      const stringErr = await probeJudgeModels(['gemma4:31b']);
      expect(stringErr).toEqual({
        reachable: false,
        host: 'http://127.0.0.1:11434',
        available: [],
        missing: ['gemma4:31b'],
        reason: 'socket hang up',
      });
    });

    it('aborts the underlying fetch signal via AbortController when list() times out', async () => {
      vi.useFakeTimers();
      const seenSignals: AbortSignal[] = [];
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(((_input: unknown, init?: RequestInit) => {
        if (init?.signal) seenSignals.push(init.signal);
        return new Promise(() => {
          /* hangs until aborted */
        });
      }) as typeof fetch);

      mockList.mockImplementation(() => {
        const wrappedFetch = clientConfigs.at(-1)?.fetch;
        if (wrappedFetch) {
          void wrappedFetch('http://127.0.0.1:11434/api/tags', { method: 'GET' }).catch(() => {});
        }
        return new Promise(() => {
          /* hung daemon */
        });
      });

      const pending = probeJudgeModels(['mistral-small:24b'], 250);
      await vi.advanceTimersByTimeAsync(250);
      const res = await pending;

      expect(res.reachable).toBe(false);
      expect(res.available).toEqual([]);
      expect(res.missing).toEqual(['mistral-small:24b']);
      expect(res.reason).toBe('Ollama timeout after 250ms');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(seenSignals).toHaveLength(1);
      expect(seenSignals[0]?.aborted).toBe(true);
    });
  });

  describe('ollamaJudge — conforms', () => {
    it('returns parsed boolean verdicts (YES -> true, NO -> false, unparseable -> null) with temperature 0', async () => {
      const judge = ollamaJudge('mistral-small:24b');
      expect(judge.name).toBe('mistral-small:24b');

      mockGenerate
        .mockResolvedValueOnce({ response: 'YES' })
        .mockResolvedValueOnce({ response: 'NO' })
        .mockResolvedValueOnce({ response: 'hard to tell honestly' });

      const req = {
        input: '3000-line file with zero comments',
        line: 'Verdict: monolithic state blob.',
        mood: 'roast' as const,
      };

      expect(await judge.conforms(req)).toBe(true);
      expect(await judge.conforms(req)).toBe(false);
      expect(await judge.conforms(req)).toBeNull();

      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'mistral-small:24b',
          stream: false,
          options: { temperature: 0 },
          prompt: expect.stringContaining('3000-line file with zero comments'),
        }),
      );
    });

    it('abstains with null on empty, whitespace, or undefined response', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const judge = ollamaJudge('gemma4:31b');
      const req = { input: 'flaky CI', line: 'Of course CI failed.', mood: 'cynic' as const };

      mockGenerate
        .mockResolvedValueOnce({ response: '' })
        .mockResolvedValueOnce({ response: '   \n\t  ' })
        .mockResolvedValueOnce({});

      expect(await judge.conforms(req)).toBeNull();
      expect(await judge.conforms(req)).toBeNull();
      expect(await judge.conforms(req)).toBeNull();
      expect(errSpy).toHaveBeenCalledTimes(3);
      expect(errSpy.mock.calls[0]?.[0]).toContain('returned empty output');
    });

    it('abstains with null without throwing on Error and non-Error generate failures', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const judge = ollamaJudge('gemma4:31b');
      const req = { input: 'flaky CI', line: 'Of course CI failed.', mood: 'cynic' as const };

      mockGenerate
        .mockRejectedValueOnce(new Error('model not found'))
        .mockRejectedValueOnce('connection reset');

      expect(await judge.conforms(req)).toBeNull();
      expect(await judge.conforms(req)).toBeNull();
      expect(errSpy).toHaveBeenCalledTimes(2);
      expect(errSpy.mock.calls[0]?.[0]).toContain('failed (model not found)');
      expect(errSpy.mock.calls[1]?.[0]).toContain('failed (connection reset)');
    });

    it('aborts via AbortController and abstains with null when conforms times out', async () => {
      vi.useFakeTimers();
      process.env.SENSOR_HUMOR_TIMEOUT_MS = '100';
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const seenSignals: AbortSignal[] = [];

      vi.spyOn(globalThis, 'fetch').mockImplementation(((_input: unknown, init?: RequestInit) => {
        if (init?.signal) seenSignals.push(init.signal);
        return new Promise(() => {});
      }) as typeof fetch);

      mockGenerate.mockImplementation(() => {
        const wrappedFetch = clientConfigs.at(-1)?.fetch;
        if (wrappedFetch) {
          void wrappedFetch('http://127.0.0.1:11434/api/generate', { method: 'POST' }).catch(() => {});
        }
        return new Promise(() => {});
      });

      const judge = ollamaJudge('mistral-small:24b');
      const pending = judge.conforms({
        input: 'prod hotfix',
        line: 'No further comment.',
        mood: 'dry',
      });

      await vi.advanceTimersByTimeAsync(100);
      const verdict = await pending;

      expect(verdict).toBeNull();
      expect(seenSignals).toHaveLength(1);
      expect(seenSignals[0]?.aborted).toBe(true);
      expect(errSpy).toHaveBeenCalledTimes(1);
      expect(errSpy.mock.calls[0]?.[0]).toContain('Ollama timeout after 100ms');
    });
  });

  describe('ollamaJudge — identify', () => {
    it('returns the parsed mood choice or null when no option matches', async () => {
      const judge = ollamaJudge('gemma4:31b');
      const options = [...MOODS];

      mockGenerate
        .mockResolvedValueOnce({ response: 'dry' })
        .mockResolvedValueOnce({ response: 'zoomer' })
        .mockResolvedValueOnce({ response: 'no idea' });

      expect(await judge.identify({ line: 'Noted. Moving on.', options })).toBe('dry');
      expect(await judge.identify({ line: 'SKILL ISSUE DETECTED no cap', options })).toBe('zoomer');
      expect(await judge.identify({ line: 'Ambiguous statement.', options })).toBeNull();

      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gemma4:31b',
          stream: false,
          options: { temperature: 0 },
          prompt: expect.stringContaining('Options:'),
        }),
      );
    });

    it('abstains with null on empty output and on generate errors', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const judge = ollamaJudge('mistral-small:24b');
      const req = { line: 'Oh honey, nice try.', options: [...MOODS] };

      mockGenerate
        .mockResolvedValueOnce({ response: '   ' })
        .mockRejectedValueOnce(new Error('500 Internal Server Error'));

      expect(await judge.identify(req)).toBeNull();
      expect(await judge.identify(req)).toBeNull();
      expect(errSpy).toHaveBeenCalledTimes(2);
      expect(errSpy.mock.calls[0]?.[0]).toContain('returned empty output');
      expect(errSpy.mock.calls[1]?.[0]).toContain('failed (500 Internal Server Error)');
    });

    it('aborts via AbortController and abstains with null when identify times out', async () => {
      vi.useFakeTimers();
      process.env.SENSOR_HUMOR_TIMEOUT_MS = '75';
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const seenSignals: AbortSignal[] = [];

      vi.spyOn(globalThis, 'fetch').mockImplementation(((_input: unknown, init?: RequestInit) => {
        if (init?.signal) seenSignals.push(init.signal);
        return new Promise(() => {});
      }) as typeof fetch);

      mockGenerate.mockImplementation(() => {
        const wrappedFetch = clientConfigs.at(-1)?.fetch;
        if (wrappedFetch) {
          void wrappedFetch('http://127.0.0.1:11434/api/generate', { method: 'POST' }).catch(() => {});
        }
        return new Promise(() => {});
      });

      const judge = ollamaJudge('gemma4:31b');
      const pending = judge.identify({
        line: 'Reportedly, the tests unionized.',
        options: [...MOODS],
      });

      await vi.advanceTimersByTimeAsync(75);
      const verdict = await pending;

      expect(verdict).toBeNull();
      expect(seenSignals).toHaveLength(1);
      expect(seenSignals[0]?.aborted).toBe(true);
      expect(errSpy).toHaveBeenCalledTimes(1);
      expect(errSpy.mock.calls[0]?.[0]).toContain('Ollama timeout after 75ms');
    });
  });
});
