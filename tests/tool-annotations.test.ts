import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { isolatePersistEnv, restorePersistEnv, snapshotPersistEnv } from './setup.js';

// createServer() builds a fresh server; importing index.ts also auto-runs main() (the CLI entry
// path). Neutralise main()'s side effects so the import is inert in-process:
//   - stdio transport → a real (dangling) InMemoryTransport, so main()'s server.connect() resolves
//     cleanly instead of touching the process's real stdio;
//   - probeOllama → a stub, so the fire-and-forget health check never touches the network.
// These mocks are file-scoped and do not affect the fresh createServer() instance's own transport,
// which the test wires to a real in-memory client below.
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
