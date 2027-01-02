import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { isolatePersistEnv, restorePersistEnv, snapshotPersistEnv } from './setup.js';
import { getSession, resetSession } from '../src/session.js';
// Importing index.ts is side-effect-free (main() is guarded by isDirectExecution()), so no
// stdio transport or Ollama probe mocks are needed to import createServer().
import { createServer } from '../src/index.js';

const ORIG_PERSIST_ENV = snapshotPersistEnv();
isolatePersistEnv();
beforeAll(() => isolatePersistEnv());
afterAll(() => restorePersistEnv(ORIG_PERSIST_ENV));

/** The four MCP annotation hints every registered tool must declare explicitly. */
const HINT_KEYS = ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'] as const;

/**
 * Behaviour-accurate expected hints per tool, derived from auditing each handler and everything it
 * calls (tools/*.ts, session.ts, ollama.ts, capture.ts):
 *   - readOnlyHint is true ONLY for handlers that are pure reads — no session mutation (tick,
 *     pushBit, setMood, useCatchphrase, addGag, resetSession), no persisted save(), no capture-row
 *     append, no subprocess, and no mutating backend call. probeOllama (debug_status) is a
 *     non-mutating liveness probe, so it does not break read-only.
 *   - openWorldHint is true for the four generating tools (they call the Ollama/LLM backend) and
 *     debug_status (it probes the backend); the purely local session tools are closed-world.
 *   - destructiveHint is true only for session_reset, which clears accumulated session state.
 *   - idempotentHint is false for anything that ticks the turn counter / accumulates per call.
 */
const EXPECTED: Record<
  string,
  { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean }
> = {
  mood_set: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  mood_get: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  comic_timing: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  roast: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  heckle: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  catchphrase_generate: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  // NOT read-only despite the "recall" name: it bumps use_count, pushes a bit, ticks, and saves.
  catchphrase_callback: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  running_gag: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  sidekick_react: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  // Read-only + open-world: reads session state, probes the backend, mutates nothing.
  debug_status: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  debug_chain: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  // The only destructive tool: wipes all session state.
  session_reset: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
};

/** Stand up the server over an in-memory transport and return exactly what tools/list emits. */
async function listToolsViaProtocol() {
  const server = createServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'annotations-test', version: '0.0.0' });
  await client.connect(clientTransport);
  try {
    const { tools } = await client.listTools();
    return tools;
  } finally {
    await client.close();
    await server.close();
  }
}

describe('tools/call error results', () => {
  it('returns machine-readable errors alongside the original flat JSON text', async () => {
    const server = createServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'error-contract-test', version: '0.0.0' });
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      const result = await client.callTool({
        name: 'running_gag',
        arguments: { setup: '', tag: 'weather' },
      });
      expect(result.isError).toBe(true);
      const content = result.content as Array<{ type: string; text: string }>;
      expect(content[0].type).toBe('text');
      const body = JSON.parse(content[0].text);
      expect(body).toMatchObject({
        code: 'validation',
        message: expect.any(String),
        hint: expect.any(String),
        retryable: false,
      });
      expect(result.structuredContent).toEqual({ ok: false, error: body });
    } finally {
      await client.close();
      await server.close();
    }
  });
});

describe('tools/list annotation hints', () => {
  it('emits all four explicit boolean hints on 100% of registered tools', async () => {
    const tools = await listToolsViaProtocol();

    // Every registered tool is accounted for (guards against a tool added without hints later).
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual(Object.keys(EXPECTED).sort());
    expect(tools).toHaveLength(Object.keys(EXPECTED).length);

    for (const tool of tools) {
      expect(tool.annotations, `${tool.name} must declare annotations`).toBeDefined();
      const annotations = tool.annotations as Record<string, unknown>;
      for (const key of HINT_KEYS) {
        expect(
          typeof annotations[key],
          `${tool.name}.${key} must be an explicit boolean (tools/list emitted ${JSON.stringify(annotations[key])})`,
        ).toBe('boolean');
      }
    }
  });

  it('emits the behaviour-accurate hint value for each tool', async () => {
    const tools = await listToolsViaProtocol();
    const byName = new Map(tools.map((t) => [t.name, t]));

    for (const [name, expected] of Object.entries(EXPECTED)) {
      const tool = byName.get(name);
      expect(tool, `tool ${name} should be registered`).toBeDefined();
      expect(tool!.annotations, `${name} annotations`).toMatchObject(expected);
    }
  });

  it('marks exactly the pure-read handlers read-only (anti-Caution audit)', async () => {
    const tools = await listToolsViaProtocol();
    const readOnly = tools
      .filter((t) => (t.annotations as { readOnlyHint?: boolean } | undefined)?.readOnlyHint === true)
      .map((t) => t.name)
      .sort();
    // Exactly the three handlers that never mutate session state, write disk, or call the backend
    // with side effects. In particular catchphrase_callback is NOT here (it mutates use_count),
    // and session_reset is NOT here (it wipes state).
    expect(readOnly).toEqual(['debug_chain', 'debug_status', 'mood_get']);
  });
});

const EXPECTED_OUTPUT_KEYS: Record<string, readonly string[]> = {
  mood_set: ['mood', 'description', 'voice_notes', 'previous_mood', 'changed'],
  mood_get: ['mood', 'description', 'session_gag_count', 'allowed_techniques'],
  comic_timing: ['rewrite', 'technique_used'],
  roast: ['roast', 'severity', 'mood'],
  heckle: ['heckle', 'mood'],
  catchphrase_generate: ['phrase', 'is_fresh'],
  catchphrase_callback: ['found', 'catchphrase'],
  running_gag: ['tag', 'setup', 'gag_count', 'created_turn'],
  sidekick_react: ['line', 'mood', 'device_used', 'delivery_beat', 'voice', 'voice_directive'],
  debug_status: ['provider', 'mood', 'prompt_version', 'generation', 'capture', 'debug'],
  debug_chain: ['count', 'traces'],
  session_reset: ['reset', 'mood', 'turn_counter'],
};

describe('tools/list output schemas & structuredContent validation', () => {
  it('declares a typed object outputSchema on 100% of registered tools', async () => {
    const tools = await listToolsViaProtocol();
    const byName = new Map(tools.map((t) => [t.name, t]));

    for (const [name, expectedKeys] of Object.entries(EXPECTED_OUTPUT_KEYS)) {
      const tool = byName.get(name);
      expect(tool, `tool ${name} should be registered`).toBeDefined();
      const schema = tool!.outputSchema as
        | { type?: string; properties?: Record<string, unknown> }
        | undefined;
      expect(schema, `${name} must declare outputSchema`).toBeDefined();
      expect(schema!.type, `${name}.outputSchema.type`).toBe('object');
      expect(schema!.properties, `${name}.outputSchema.properties`).toBeDefined();
      for (const key of expectedKeys) {
        expect(schema!.properties, `${name}.outputSchema missing key "${key}"`).toHaveProperty(key);
      }
    }
  });

  it('returns SDK-validated structuredContent alongside backward-compatible JSON text', async () => {
    resetSession();
    const server = createServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'output-schema-test', version: '0.0.0' });
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      const resetRes = await client.callTool({ name: 'session_reset', arguments: {} });
      expect(resetRes.isError).toBeFalsy();
      const resetText = JSON.parse((resetRes.content as Array<{ text: string }>)[0].text);
      expect(resetRes.structuredContent).toEqual(resetText);
      expect(resetRes.structuredContent).toEqual({ reset: true, mood: 'dry', turn_counter: 0 });

      const setRes = await client.callTool({
        name: 'mood_set',
        arguments: { style: 'roast', direction: 'skeptical of YAML', autonomy: 'guided' },
      });
      expect(setRes.isError).toBeFalsy();
      const setText = JSON.parse((setRes.content as Array<{ text: string }>)[0].text);
      expect(setRes.structuredContent).toEqual(setText);
      expect((setRes.structuredContent as { mood: string; changed: boolean }).mood).toBe('roast');
      expect((setRes.structuredContent as { changed: boolean }).changed).toBe(true);

      const getRes = await client.callTool({ name: 'mood_get', arguments: {} });
      expect(getRes.isError).toBeFalsy();
      const getText = JSON.parse((getRes.content as Array<{ text: string }>)[0].text);
      expect(getRes.structuredContent).toEqual(getText);

      const gagRes = await client.callTool({
        name: 'running_gag',
        arguments: { setup: 'the deadbeef pointer keeps coming back', tag: 'deadbeef' },
      });
      expect(gagRes.isError).toBeFalsy();
      const gagText = JSON.parse((gagRes.content as Array<{ text: string }>)[0].text);
      expect(gagRes.structuredContent).toEqual(gagText);

      const emptyCbRes = await client.callTool({ name: 'catchphrase_callback', arguments: {} });
      expect(emptyCbRes.isError).toBeFalsy();
      expect((emptyCbRes.content as Array<{ text: string }>)[0].text).toBe('null');
      expect(emptyCbRes.structuredContent).toEqual({ found: false, catchphrase: null });

      getSession().useCatchphrase('Ship it and pray.');
      const hitCbRes = await client.callTool({ name: 'catchphrase_callback', arguments: {} });
      expect(hitCbRes.isError).toBeFalsy();
      const hitCbText = JSON.parse((hitCbRes.content as Array<{ text: string }>)[0].text);
      expect(hitCbRes.structuredContent).toEqual({ found: true, catchphrase: hitCbText });

      const chainRes = await client.callTool({ name: 'debug_chain', arguments: { limit: 5 } });
      expect(chainRes.isError).toBeFalsy();
      const chainText = JSON.parse((chainRes.content as Array<{ text: string }>)[0].text);
      expect(Array.isArray(chainText)).toBe(true);
      expect(chainRes.structuredContent).toEqual({ count: chainText.length, traces: chainText });

      const statusRes = await client.callTool({ name: 'debug_status', arguments: {} });
      expect(statusRes.isError).toBeFalsy();
      const statusText = JSON.parse((statusRes.content as Array<{ text: string }>)[0].text);
      expect(statusRes.structuredContent).toEqual(statusText);
    } finally {
      resetSession();
      await client.close();
      await server.close();
    }
  });
});
