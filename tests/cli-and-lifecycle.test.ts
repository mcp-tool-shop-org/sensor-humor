import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { EventEmitter } from 'node:events';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { isolatePersistEnv, restorePersistEnv, snapshotPersistEnv } from './setup.js';
import {
  attachStdioLifecycle,
  CLI_HELP_TEXT,
  isDirectExecution,
  runCliSubcommand,
  SERVER_VERSION,
} from '../src/index.js';

const ORIG_PERSIST_ENV = snapshotPersistEnv();
isolatePersistEnv();
beforeAll(() => isolatePersistEnv());
afterAll(() => restorePersistEnv(ORIG_PERSIST_ENV));

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const BIN_PATH = resolve(REPO_ROOT, 'dist', 'index.js');
const SRC_INDEX_PATH = resolve(REPO_ROOT, 'src', 'index.ts');
const TSX_CLI_PATH = resolve(REPO_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');

function cliEntryArgs(args: string[]): string[] {
  return existsSync(BIN_PATH) ? [BIN_PATH, ...args] : [TSX_CLI_PATH, SRC_INDEX_PATH, ...args];
}

describe('direct-execution guard and side-effect-free import (b1377ad0)', () => {
  it('importing src/index.ts does not construct StdioServerTransport, probe Ollama, or register exit handlers', async () => {
    vi.resetModules();

    const stdioCtor = vi.fn();
    const probeSpy = vi.fn(async () => ({
      reachable: true,
      model_available: true,
      model: 'qwen2.5:7b',
    }));

    vi.doMock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
      StdioServerTransport: vi.fn().mockImplementation(function (this: unknown) {
        stdioCtor();
        return {};
      }),
    }));
    vi.doMock('../src/ollama.js', async () => {
      const actual = await vi.importActual<typeof import('../src/ollama.js')>('../src/ollama.js');
      return { ...actual, probeOllama: probeSpy };
    });

    const beforeSigint = process.listenerCount('SIGINT');
    const beforeSigterm = process.listenerCount('SIGTERM');
    const beforeStdinEnd = process.stdin.listenerCount('end');
    const beforeStdinClose = process.stdin.listenerCount('close');

    const mod = await import('../src/index.js');
    expect(typeof mod.createServer).toBe('function');

    // Flush microtasks so an unguarded async main() would have executed.
    await new Promise((r) => setTimeout(r, 20));

    expect(stdioCtor).not.toHaveBeenCalled();
    expect(probeSpy).not.toHaveBeenCalled();
    expect(process.listenerCount('SIGINT')).toBe(beforeSigint);
    expect(process.listenerCount('SIGTERM')).toBe(beforeSigterm);
    expect(process.stdin.listenerCount('end')).toBe(beforeStdinEnd);
    expect(process.stdin.listenerCount('close')).toBe(beforeStdinClose);

    vi.doUnmock('@modelcontextprotocol/sdk/server/stdio.js');
    vi.doUnmock('../src/ollama.js');
    vi.resetModules();
  });

  it('isDirectExecution handles missing/unresolvable argv1, Windows casing, and symlinks safely', () => {
    const moduleUrl = pathToFileURL(SRC_INDEX_PATH).href;

    expect(isDirectExecution(undefined, moduleUrl)).toBe(false);
    expect(isDirectExecution('', moduleUrl)).toBe(false);
    expect(isDirectExecution('/definitely/nonexistent/path/index.js', moduleUrl)).toBe(false);
    expect(isDirectExecution(resolve(REPO_ROOT, 'package.json'), moduleUrl)).toBe(false);
    expect(isDirectExecution(SRC_INDEX_PATH, moduleUrl)).toBe(true);

    // Case-insensitive path comparison on win32
    const swappedCase =
      SRC_INDEX_PATH[0] === SRC_INDEX_PATH[0]!.toUpperCase()
        ? SRC_INDEX_PATH[0]!.toLowerCase() + SRC_INDEX_PATH.slice(1)
        : SRC_INDEX_PATH[0]!.toUpperCase() + SRC_INDEX_PATH.slice(1);
    if (process.platform === 'win32') {
      expect(isDirectExecution(swappedCase, moduleUrl, 'win32')).toBe(true);
    }

    // Symlink resolution via realpathSync (when host permits symlinks)
    const dir = mkdtempSync(join(tmpdir(), 'sh-direct-exec-'));
    try {
      const targetFile = join(dir, 'target.mjs');
      const linkFile = join(dir, 'bin-link.mjs');
      writeFileSync(targetFile, 'export {};\n', 'utf8');
      let symlinkCreated = false;
      try {
        symlinkSync(targetFile, linkFile);
        symlinkCreated = true;
      } catch {
        // Windows without Developer Mode / SeCreateSymbolicLinkPrivilege may refuse file symlinks.
      }
      if (symlinkCreated) {
        expect(isDirectExecution(linkFile, pathToFileURL(targetFile).href)).toBe(true);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('strict parseArgs CLI and documented SENSOR_HUMOR_* help (e4112035)', () => {
  it('handles --version, -v, -V, --help, -h, and rejects unknown flags or positionals with exit code 2', () => {
    expect(runCliSubcommand([])).toEqual({ handled: false });

    for (const flag of ['--version', '-v', '-V']) {
      expect(runCliSubcommand([flag])).toEqual({
        handled: true,
        exitCode: 0,
        stdout: SERVER_VERSION,
      });
    }

    for (const flag of ['--help', '-h']) {
      const res = runCliSubcommand([flag]);
      expect(res).toEqual({
        handled: true,
        exitCode: 0,
        stdout: CLI_HELP_TEXT,
      });
    }

    for (const envName of [
      'SENSOR_HUMOR_PROVIDER',
      'SENSOR_HUMOR_MODEL',
      'SENSOR_HUMOR_AUTONOMY',
      'SENSOR_HUMOR_TEMPERATURE',
      'SENSOR_HUMOR_TIMEOUT_MS',
      'SENSOR_HUMOR_MAX_RETRIES',
      'SENSOR_HUMOR_PROMPT_VERSION',
      'SENSOR_HUMOR_MAX_CALLS_PER_MIN',
      'SENSOR_HUMOR_ALLOW_INSECURE_HTTP',
      'SENSOR_HUMOR_THINKING_LEVEL',
      'SENSOR_HUMOR_GEMINI_BASE_URL',
      'SENSOR_HUMOR_GEMINI_STORE',
      'SENSOR_HUMOR_COLAB_GPU',
      'SENSOR_HUMOR_COLAB_SESSION',
      'SENSOR_HUMOR_COLAB_STOP_ON_EXIT',
      'SENSOR_HUMOR_PERSIST',
      'SENSOR_HUMOR_SESSION_DIR',
      'SENSOR_HUMOR_GAG_MIN_DISTANCE',
      'SENSOR_HUMOR_GAG_MAX_FIRES',
      'SENSOR_HUMOR_DEBUG',
      'SENSOR_HUMOR_FULL_TRACE',
      'SENSOR_HUMOR_CAPTURE',
      'SENSOR_HUMOR_CAPTURE_SOURCE',
      'SENSOR_HUMOR_SOUNDBOARD_URL',
      'SENSOR_HUMOR_SOUNDBOARD_TOKEN',
      'SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK',
      'SENSOR_HUMOR_SOUNDBOARD_AMBIENT',
      'SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS',
    ]) {
      expect(CLI_HELP_TEXT, `CLI_HELP_TEXT must document ${envName}`).toContain(envName);
    }

    for (const badArgs of [
      ['--unknown'],
      ['-x'],
      ['--V'],
      ['badcmd'],
      ['--version', 'extra'],
      ['--version', '--unknown'],
      ['--version=true'],
      ['--', '-v'],
    ]) {
      const res = runCliSubcommand(badArgs);
      expect(res.handled, `expected handled for ${JSON.stringify(badArgs)}`).toBe(true);
      if (res.handled) {
        expect(res.exitCode).toBe(2);
        expect(res.stdout).toBeUndefined();
        expect(res.stderr).toContain('[sensor-humor]');
        expect(res.stderr).toContain('sensor-humor --help');
      }
    }
  });
});

describe('idempotent stdio EOF and signal lifecycle teardown (4f43139e)', () => {
  function makeMockRig(opts: { exitOnComplete?: boolean; hardExitMs?: number } = {}) {
    const stdin = new EventEmitter() as EventEmitter & {
      readableEnded?: boolean;
      destroyed?: boolean;
    };
    const procEmitter = new EventEmitter();
    const exitSpy = vi.fn();
    const proc = {
      on: procEmitter.on.bind(procEmitter),
      off: procEmitter.off.bind(procEmitter),
      exit: exitSpy as unknown as NodeJS.Process['exit'],
    };
    const prevOnClose = vi.fn();
    const transport: { onclose?: (() => void) | undefined } = { onclose: prevOnClose };
    const sidecarSpy = vi.fn(async () => undefined);
    const colabSpy = vi.fn(async (_ms?: number) => true);
    const serverCloseSpy = vi.fn(async () => {
      // Simulate real MCP SDK server.close() invoking transport.onclose() re-entrantly.
      transport.onclose?.();
    });
    const logSpy = vi.fn();

    const handle = attachStdioLifecycle({
      server: { close: serverCloseSpy },
      transport,
      stdin,
      proc,
      onShutdownSidecar: sidecarSpy,
      onShutdownColab: colabSpy,
      hardExitMs: opts.hardExitMs ?? 4000,
      exitOnComplete: opts.exitOnComplete ?? false,
      log: logSpy,
    });

    return {
      stdin,
      procEmitter,
      exitSpy,
      prevOnClose,
      transport,
      sidecarSpy,
      colabSpy,
      serverCloseSpy,
      logSpy,
      handle,
    };
  }

  it.each(['stdin:end', 'stdin:close', 'transport:onclose', 'SIGINT', 'SIGTERM'] as const)(
    'runs shutdownSidecarBridge, shutdownColabIfOwned(3000), and server.close exactly once on %s even when other triggers fire',
    async (trigger) => {
      const rig = makeMockRig({ exitOnComplete: false });

      if (trigger === 'stdin:end') {
        rig.stdin.emit('end');
      } else if (trigger === 'stdin:close') {
        rig.stdin.emit('close');
      } else if (trigger === 'transport:onclose') {
        rig.transport.onclose?.();
      } else if (trigger === 'SIGINT') {
        rig.procEmitter.emit('SIGINT');
      } else {
        rig.procEmitter.emit('SIGTERM');
      }

      // Fire all remaining triggers back-to-back to verify strict idempotency.
      rig.stdin.emit('end');
      rig.stdin.emit('close');
      rig.procEmitter.emit('SIGINT');
      rig.procEmitter.emit('SIGTERM');
      await rig.handle.shutdown();

      expect(rig.sidecarSpy).toHaveBeenCalledTimes(1);
      expect(rig.colabSpy).toHaveBeenCalledTimes(1);
      expect(rig.colabSpy).toHaveBeenCalledWith(3000);
      expect(rig.serverCloseSpy).toHaveBeenCalledTimes(1);
      expect(rig.logSpy).toHaveBeenCalledTimes(1);
      expect(rig.logSpy).toHaveBeenCalledWith('[sensor-humor] Shutting down...');
      expect(rig.exitSpy).not.toHaveBeenCalled();

      // Listeners were detached cleanly on shutdown.
      expect(rig.stdin.listenerCount('end')).toBe(0);
      expect(rig.stdin.listenerCount('close')).toBe(0);
      expect(rig.procEmitter.listenerCount('SIGINT')).toBe(0);
      expect(rig.procEmitter.listenerCount('SIGTERM')).toBe(0);
      expect(rig.transport.onclose).toBe(rig.prevOnClose);
    },
  );

  it('detach() cleanly removes all listeners and restores transport.onclose without exiting or running teardown', () => {
    const rig = makeMockRig({ exitOnComplete: true });
    expect(rig.stdin.listenerCount('end')).toBe(1);
    expect(rig.stdin.listenerCount('close')).toBe(1);
    expect(rig.procEmitter.listenerCount('SIGINT')).toBe(1);
    expect(rig.procEmitter.listenerCount('SIGTERM')).toBe(1);

    rig.handle.detach();

    expect(rig.stdin.listenerCount('end')).toBe(0);
    expect(rig.stdin.listenerCount('close')).toBe(0);
    expect(rig.procEmitter.listenerCount('SIGINT')).toBe(0);
    expect(rig.procEmitter.listenerCount('SIGTERM')).toBe(0);
    expect(rig.transport.onclose).toBe(rig.prevOnClose);
    expect(rig.sidecarSpy).not.toHaveBeenCalled();
    expect(rig.colabSpy).not.toHaveBeenCalled();
    expect(rig.serverCloseSpy).not.toHaveBeenCalled();
    expect(rig.exitSpy).not.toHaveBeenCalled();
  });

  it('triggers bounded hard-exit timeout if cleanup hangs when exitOnComplete is true', () => {
    vi.useFakeTimers();
    try {
      const stdin = new EventEmitter();
      const procEmitter = new EventEmitter();
      const exitSpy = vi.fn();
      const proc = {
        on: procEmitter.on.bind(procEmitter),
        off: procEmitter.off.bind(procEmitter),
        exit: exitSpy as unknown as NodeJS.Process['exit'],
      };
      const never = () => new Promise<void>(() => undefined);

      const handle = attachStdioLifecycle({
        server: { close: never },
        transport: {},
        stdin,
        proc,
        onShutdownSidecar: never,
        onShutdownColab: () => new Promise<boolean>(() => undefined),
        hardExitMs: 4000,
        exitOnComplete: true,
        log: vi.fn(),
      });

      stdin.emit('end');
      expect(exitSpy).not.toHaveBeenCalled();
      vi.advanceTimersByTime(4000);
      expect(exitSpy).toHaveBeenCalledWith(0);
      handle.detach();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('real spawned CLI entrypoint checks (dist/index.js)', () => {
  it('advertises the package version during the stdio handshake', async () => {
    const { version } = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: cliEntryArgs([]),
      cwd: REPO_ROOT,
      env: {
        SENSOR_HUMOR_PROVIDER: 'ollama',
        OLLAMA_HOST: 'http://127.0.0.1:1',
        SENSOR_HUMOR_PERSIST: 'false',
      },
      stderr: 'pipe',
    });
    const client = new Client({ name: 'version-check', version: '1.0.0' });
    try {
      await client.connect(transport, { timeout: 10_000 });
      expect(client.getServerVersion()).toMatchObject({ name: 'sensor-humor', version });
    } finally {
      await client.close();
    }
  }, 15_000);

  it('exits 0 on -v, -V, --version, --help and lists SENSOR_HUMOR_* env vars on stdout', () => {
    for (const flag of ['-v', '-V', '--version']) {
      const res = spawnSync(process.execPath, cliEntryArgs([flag]), {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15_000,
      });
      expect(res.status, `${flag} exit code`).toBe(0);
      expect(res.stdout.trim()).toBe(SERVER_VERSION);
      expect(res.stderr).toBe('');
    }

    const helpRes = spawnSync(process.execPath, cliEntryArgs(['--help']), {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(helpRes.status).toBe(0);
    expect(helpRes.stderr).toBe('');
    expect(helpRes.stdout).toContain('SENSOR_HUMOR_PROVIDER');
    expect(helpRes.stdout).toContain('SENSOR_HUMOR_SOUNDBOARD_URL');
    expect(helpRes.stdout).toContain('SENSOR_HUMOR_PERSIST');
    expect(helpRes.stdout).toContain('SENSOR_HUMOR_CAPTURE');
  });

  it('exits 2 on stderr with zero stdout for --unknown and badcmd without connecting stdio', () => {
    for (const bad of ['--unknown', 'badcmd']) {
      const res = spawnSync(process.execPath, cliEntryArgs([bad]), {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15_000,
      });
      expect(res.status, `${bad} exit code`).toBe(2);
      expect(res.stdout).toBe('');
      expect(res.stderr).toContain('[sensor-humor]');
      expect(res.stderr).toContain(bad);
    }
  });

  it('exits cleanly with code 0 and zero stdout diagnostics on stdio EOF', async () => {
    const result = await new Promise<{ code: number | null; stdout: string; stderr: string }>(
      (resolvePromise, rejectPromise) => {
        const child = spawn(process.execPath, cliEntryArgs([]), {
          cwd: REPO_ROOT,
          stdio: ['pipe', 'pipe', 'pipe'],
          env: {
            ...process.env,
            SENSOR_HUMOR_PROVIDER: 'ollama',
            OLLAMA_HOST: 'http://127.0.0.1:1',
            SENSOR_HUMOR_PERSIST: 'false',
          },
        });

        let stdout = '';
        let stderr = '';
        let eofSent = false;

        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          rejectPromise(new Error(`Spawned CLI hung on stdio EOF. stderr=${stderr}`));
        }, 12_000);

        child.stdout.on('data', (chunk: Buffer) => {
          stdout += chunk.toString('utf8');
        });
        child.stderr.on('data', (chunk: Buffer) => {
          stderr += chunk.toString('utf8');
          if (!eofSent && stderr.includes('running on stdio')) {
            eofSent = true;
            child.stdin.end();
          }
        });
        child.on('error', (err) => {
          clearTimeout(timer);
          rejectPromise(err);
        });
        child.on('exit', (code) => {
          clearTimeout(timer);
          resolvePromise({ code, stdout, stderr });
        });
      },
    );

    expect(result.code).toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr.split(/\r?\n/)).toContain(`[sensor-humor] MCP server v${SERVER_VERSION} running on stdio`);
    expect(result.stderr).toContain('[sensor-humor] Shutting down...');
  });

  it('has zero deprecated server.tool( calls in src/index.ts (91d42c90)', () => {
    const src = readFileSync(SRC_INDEX_PATH, 'utf8');
    expect(src.match(/server\.tool\(/g)).toBeNull();
    expect(src.match(/server\.registerTool\(/g)?.length).toBe(12);
  });
});
