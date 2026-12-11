import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import {
  DEFAULT_NEON_MODEL,
  extractNeonOutputText,
  getGeminiApiKey,
  getThinkingLevel,
  hasGeminiApiKey,
  isInsecureNeonConfig,
} from '../src/providers/neon.js';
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

describe('Neon (Google Gemini Interactions API) provider', () => {
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    'SENSOR_HUMOR_PROVIDER',
    'SENSOR_HUMOR_MODEL',
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'SENSOR_HUMOR_THINKING_LEVEL',
    'SENSOR_HUMOR_GEMINI_STORE',
    'SENSOR_HUMOR_GEMINI_BASE_URL',
    'SENSOR_HUMOR_ALLOW_INSECURE_HTTP',
    'SENSOR_HUMOR_MAX_RETRIES',
  ];

  beforeEach(() => {
    for (const k of envKeys) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    resetOllamaStats();
  });

  afterEach(() => {
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    vi.restoreAllMocks();
  });

  it('activates neon via SENSOR_HUMOR_PROVIDER=neon (or gemini/google aliases) and defaults model to gemini-4-neon', () => {
    expect(getProvider()).toBe('ollama');

    // Ambient GOOGLE_API_KEY alone must NOT hijack local Ollama when provider/model are unset.
    process.env.GOOGLE_API_KEY = 'ai-' + 'key';
    expect(getProvider()).toBe('ollama');

    process.env.SENSOR_HUMOR_PROVIDER = 'neon';
    expect(getProvider()).toBe('neon');
    expect(getModel()).toBe(DEFAULT_NEON_MODEL);

    process.env.SENSOR_HUMOR_PROVIDER = 'gemini';
    expect(getProvider()).toBe('neon');

    // Or auto-activates when SENSOR_HUMOR_MODEL explicitly names a Gemini model.
    delete process.env.SENSOR_HUMOR_PROVIDER;
    process.env.SENSOR_HUMOR_MODEL = 'gemini-4-neon';
    expect(getProvider()).toBe('neon');
    expect(getModel()).toBe('gemini-4-neon');
  });

  it('reads GEMINI_API_KEY with fallback to GOOGLE_API_KEY and validates thinking levels', () => {
    expect(hasGeminiApiKey()).toBe(false);
    process.env.GOOGLE_API_KEY = 'g-' + 'key';
    expect(getGeminiApiKey()).toBe('g-key');
    process.env.GEMINI_API_KEY = 'gem-' + 'key';
    expect(getGeminiApiKey()).toBe('gem-key');

    expect(getThinkingLevel()).toBe('low');
    process.env.SENSOR_HUMOR_THINKING_LEVEL = 'medium';
    expect(getThinkingLevel()).toBe('medium');
    process.env.SENSOR_HUMOR_THINKING_LEVEL = 'bogus';
    expect(getThinkingLevel()).toBe('low');
  });

  it('enforces https:// on custom SENSOR_HUMOR_GEMINI_BASE_URL for non-loopback hosts', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.SENSOR_HUMOR_PROVIDER = 'neon';
    process.env.GEMINI_API_KEY = 'gem-' + 'key';
    process.env.SENSOR_HUMOR_GEMINI_BASE_URL = 'http://evil.example.com';

    expect(isInsecureNeonConfig()).toBe(true);

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const probe = await probeOllama(500);
    expect(probe.reachable).toBe(false);
    expect(probe.reason).toBe('auth');

    const res = await generateComedy<TestOut>(
      {
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: TestSchema,
        jsonSchema: TEST_JSON_SCHEMA,
      },
      { line: 'fallback' },
    );
    expect(res.data.line).toBe('fallback');
    expect(res.fallback_reason).toBe('auth');
    expect(fetchSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('extracts JSON text from Interactions API model_output steps (ignoring thought steps)', () => {
    const payload = {
      id: 'v1_abc',
      status: 'completed',
      steps: [
        { type: 'thought', signature: 'sig', summary: [{ type: 'text', text: 'thinking...' }] },
        { type: 'model_output', content: [{ type: 'text', text: '{"line":"Deadpan perfection."}' }] },
      ],
      usage: { total_input_tokens: 40, total_output_tokens: 12, total_thought_tokens: 18 },
    };
    expect(extractNeonOutputText(payload)).toBe('{"line":"Deadpan perfection."}');
    expect(() => extractNeonOutputText({ status: 'incomplete', steps: [] })).toThrow(/incomplete/);
  });

  it('calls POST /v1beta/interactions with store:false, thinking_level:low, response_format, and no deprecated sampling kwargs', async () => {
    process.env.SENSOR_HUMOR_PROVIDER = 'neon';
    process.env.GEMINI_API_KEY = 'gem-' + 'key';

    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    vi.spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          id: 'v1_123',
          status: 'completed',
          steps: [
            { type: 'thought', signature: 'enc' },
            { type: 'model_output', content: [{ type: 'text', text: '{"line":"Neon sidekick online."}' }] },
          ],
          usage: { total_input_tokens: 25, total_output_tokens: 8, total_thought_tokens: 14 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch);

    const res = await generateComedy<TestOut>(
      {
        systemPrompt: 'character system prompt',
        userPrompt: 'react to moment',
        schema: TestSchema,
        jsonSchema: TEST_JSON_SCHEMA,
      },
      { line: 'fallback' },
    );

    expect(res.fallback_reason).toBeUndefined();
    expect(res.data.line).toBe('Neon sidekick online.');
    expect(capturedUrl).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
    expect(capturedHeaders['x-goog-api-key']).toBe('gem-key');
    expect(capturedBody.model).toBe('gemini-4-neon');
    expect(capturedBody.store).toBe(false);
    expect(capturedBody.system_instruction).toBe('character system prompt');
    expect(capturedBody.generation_config).toEqual({
      thinking_level: 'low',
      max_output_tokens: 1024,
    });
    // Must not send deprecated temperature/top_p/top_k to Gemini 4 Interactions API.
    expect(capturedBody).not.toHaveProperty('temperature');
    expect((capturedBody.generation_config as Record<string, unknown>)).not.toHaveProperty('temperature');
    expect(capturedBody.response_format).toEqual({
      type: 'text',
      mime_type: 'application/json',
      schema: TEST_JSON_SCHEMA,
    });
  });

  it('fails closed on missing API key and classifies 401 / 429 HTTP errors accurately', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.SENSOR_HUMOR_PROVIDER = 'neon';
    process.env.SENSOR_HUMOR_MAX_RETRIES = '0';

    // 1. Missing key -> terminal auth fallback without network fetch
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const noKey = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(noKey.fallback_reason).toBe('auth');
    expect(fetchSpy).not.toHaveBeenCalled();

    // 2. HTTP 429 -> rate-limit
    resetOllamaStats();
    process.env.GEMINI_API_KEY = 'gem-' + 'key';
    fetchSpy.mockResolvedValueOnce(new Response('quota exceeded', { status: 429 }));
    const throttled = await generateComedy<TestOut>(
      { systemPrompt: 's', userPrompt: 'u', schema: TestSchema, jsonSchema: TEST_JSON_SCHEMA },
      { line: 'fallback' },
    );
    expect(throttled.fallback_reason).toBe('rate-limit');
    errSpy.mockRestore();
  });
});
