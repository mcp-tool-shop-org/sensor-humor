import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isolatePersistEnv, restorePersistEnv, snapshotPersistEnv } from './setup.js';
import {
  buildCompassClientConfig,
  buildCompassConfig,
  buildHumorCompassClientConfig,
  buildHumorCompassConfig,
  CLI_HELP_TEXT,
  COMPASS_CLIENTS,
  COMPASS_EMBEDDERS,
  COMPASS_HELP_TEXT,
  COMPASS_MODES,
  COMPASS_RUNNERS,
  CompassOptionError,
  HUMOR_COMPASS_BACKEND,
  HUMOR_COMPASS_KEYWORDS,
  HUMOR_COMPASS_PROVIDERS,
  runCliSubcommand,
  runCompassCliArgs,
  SERVER_VERSION,
  STUDIO_SERVER_IDS,
} from '../src/index.js';

const ORIG_PERSIST_ENV = snapshotPersistEnv();
isolatePersistEnv();
beforeAll(() => isolatePersistEnv());
afterAll(() => restorePersistEnv(ORIG_PERSIST_ENV));

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const BIN_PATH = resolve(REPO_ROOT, 'dist', 'index.js');
const COMPASS_SRC_PATH = resolve(REPO_ROOT, 'src', 'compass.ts');
const SRC_INDEX_PATH = resolve(REPO_ROOT, 'src', 'index.ts');
const TSX_CLI_PATH = resolve(REPO_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');

function cliEntryArgs(args: string[]): string[] {
  return existsSync(BIN_PATH) ? [BIN_PATH, ...args] : [TSX_CLI_PATH, SRC_INDEX_PATH, ...args];
}

describe('sensor-humor Tool Compass (v2.6+) integration', () => {
  it('keeps src/compass.ts pure in-memory with zero disk/network/subprocess side effects', () => {
    const src = readFileSync(COMPASS_SRC_PATH, 'utf8');
    expect(src).not.toMatch(/node:fs|['"]fs['"]|writeFile|child_process|node:http|node:https|fetch\(/);
    expect(buildCompassConfig).toBe(buildHumorCompassConfig);
    expect(buildCompassClientConfig).toBe(buildHumorCompassClientConfig);
  });

  it('builds creative-worlds, jam-studio, solo, and full-studio gateway manifests matching tool-compass v2.6.0', () => {
    expect(COMPASS_MODES).toEqual(['creative-worlds', 'jam-studio', 'solo', 'full-studio']);
    expect(COMPASS_EMBEDDERS).toEqual(['ollama', 'npu', 'openai-compatible', 'hash']);
    expect(HUMOR_COMPASS_PROVIDERS).toEqual(['ollama', 'neon', 'colab']);
    expect(STUDIO_SERVER_IDS).toEqual([
      'humor',
      'dramaturg',
      'voice',
      'jam',
      'storyboard',
      'world',
      'intern',
      'knowledge',
      'polyglot',
    ]);
    expect(HUMOR_COMPASS_BACKEND.command).toBe('npx');
    expect(HUMOR_COMPASS_BACKEND.args).toEqual(['-y', '@mcptoolshop/sensor-humor']);

    for (const requiredKeyword of [
      'humor',
      'comedy',
      'sidekick',
      'improv',
      'roast',
      'punch-up',
      'banter',
      'mood',
      'character',
      'prosody',
      'voice-directive',
      'ssml',
      'writers-room',
      'comedic',
      'timing',
      'rapport',
      'dry',
      'cynic',
      'cheeky',
      'chaotic',
      'zoomer',
    ]) {
      expect(HUMOR_COMPASS_KEYWORDS).toContain(requiredKeyword);
    }

    // Default preset is creative-worlds
    const creativeDefault = buildHumorCompassConfig();
    expect(creativeDefault.embedding_provider).toBe('ollama');
    expect(creativeDefault.ollama_url).toBe('http://localhost:11434');
    expect(creativeDefault.embedding_model).toBe('nomic-embed-text');
    expect(creativeDefault.default_top_k).toBe(6);
    expect(creativeDefault.min_confidence).toBe(0.25);
    expect(creativeDefault.hybrid_search).toBe(true);
    expect(creativeDefault.progressive_disclosure).toBe(true);
    expect(creativeDefault.compass_inline_schemas_top_n).toBe(2);
    expect(creativeDefault.auto_sync).toBe(true);
    expect(Object.keys(creativeDefault.backends)).toEqual([
      'humor',
      'dramaturg',
      'voice',
      'storyboard',
      'world',
      'intern',
    ]);
    expect(creativeDefault.backends.humor.args).toEqual(['-y', '@mcptoolshop/sensor-humor']);
    expect(creativeDefault.backends.humor.env).toEqual({});
    expect(creativeDefault.backends.humor.keywords).toEqual([...HUMOR_COMPASS_KEYWORDS]);
    expect(creativeDefault.backends.dramaturg.args).toEqual(['-y', '@mcptoolshop/sensor-dramaturg']);
    expect(creativeDefault.backends.dramaturg.default_timeout).toBe(60.0);
    expect(creativeDefault.backends.dramaturg.category).toBe('creative');
    expect(creativeDefault.backends.dramaturg.description).toContain('11 C3-safe tools');
    expect(creativeDefault.backends.dramaturg.keywords).toContain('dramaturg');
    expect(creativeDefault.backends.voice.args).toEqual(['-y', '@mcptoolshop/voice-soundboard-mcp']);
    expect(creativeDefault.backends.storyboard.args).toEqual(['-y', '@storyboard-os/mcp']);
    expect(creativeDefault.backends.storyboard.description).toContain('10 C3-safe tools');
    expect(creativeDefault.backends.world.args).toEqual(['-y', '@world-forge/mcp']);
    expect(creativeDefault.backends.intern.args).toEqual(['-y', 'ollama-intern-mcp']);

    // jam-studio preset
    const jamStudio = buildHumorCompassConfig({ mode: 'jam-studio', provider: 'neon' });
    expect(Object.keys(jamStudio.backends)).toEqual(['humor', 'voice', 'jam']);
    expect(jamStudio.backends.humor.env).toEqual({ SENSOR_HUMOR_PROVIDER: 'neon' });
    expect(jamStudio.backends.jam.args).toEqual([
      '-y',
      '-p',
      '@mcptoolshop/ai-jam-sessions',
      'ai-jam-sessions-mcp',
    ]);

    // solo preset + local path + provider colab
    const soloLocal = buildHumorCompassConfig({
      mode: 'solo',
      provider: 'colab',
      local: true,
      localServerPath: '/repo/dist/index.js',
      inlineSchemasTopN: 4,
    });
    expect(Object.keys(soloLocal.backends)).toEqual(['humor']);
    expect(soloLocal.backends.humor.command).toBe('node');
    expect(soloLocal.backends.humor.args).toEqual(['/repo/dist/index.js']);
    expect(soloLocal.backends.humor.env).toEqual({ SENSOR_HUMOR_PROVIDER: 'colab' });
    expect(soloLocal.compass_inline_schemas_top_n).toBe(4);

    const defaultLocal = buildHumorCompassConfig({ mode: 'solo', local: true });
    expect(defaultLocal.backends.humor.command).toBe('node');
    expect(defaultLocal.backends.humor.args[0]).toMatch(/dist[\\/]index\.js$/);

    // full-studio preset verifies all 9 exact verified backend commands & args
    const full = buildHumorCompassConfig({ mode: 'full-studio', provider: 'ollama' });
    expect(Object.keys(full.backends)).toEqual([...STUDIO_SERVER_IDS]);
    expect(full.backends.humor.env).toEqual({ SENSOR_HUMOR_PROVIDER: 'ollama' });
    expect(full.backends.dramaturg.args).toEqual(['-y', '@mcptoolshop/sensor-dramaturg']);
    expect(full.backends.dramaturg.default_timeout).toBe(60.0);
    expect(full.backends.storyboard.description).toContain('10 C3-safe tools');
    expect(full.backends.knowledge.args).toEqual([
      '-y',
      '-p',
      '@mcptoolshop/repo-knowledge',
      'rk',
      'mcp',
    ]);
    expect(full.backends.polyglot.args).toEqual(['-y', '@mcptoolshop/polyglot-mcp']);

    // --servers explicit subset with deduplication & trim
    const subset = buildHumorCompassConfig({ servers: [' humor ', 'voice', 'humor'] });
    expect(Object.keys(subset.backends)).toEqual(['humor', 'voice']);
  });

  it('supports ollama, npu, openai-compatible, and hash embedders and rejects invalid options', () => {
    const customOllama = buildHumorCompassConfig({
      embedder: 'ollama',
      embedUrl: 'http://127.0.0.1:22434',
      embedModel: 'mxbai-embed-large',
    });
    expect(customOllama.embedding_provider).toBe('ollama');
    expect(customOllama.ollama_url).toBe('http://127.0.0.1:22434');
    expect(customOllama.embedding_model).toBe('mxbai-embed-large');

    const npu = buildHumorCompassConfig({ embedder: 'npu' });
    expect(npu.embedding_provider).toBe('ollama');
    expect(npu.ollama_url).toBe('http://127.0.0.1:11491');
    expect(npu.embedding_model).toBe('bge-base-en-v1.5');
    expect(npu.embedding_query_prefix).toBe('');
    expect(npu.embedding_document_prefix).toBe('');

    const npuCustom = buildHumorCompassConfig({
      embedder: 'npu',
      embedUrl: 'http://127.0.0.1:11499',
      embedModel: 'bge-small-en-v1.5',
    });
    expect(npuCustom.ollama_url).toBe('http://127.0.0.1:11499');
    expect(npuCustom.embedding_model).toBe('bge-small-en-v1.5');

    const openaiDefaults = buildHumorCompassConfig({ embedder: 'openai-compatible' });
    expect(openaiDefaults.embedding_provider).toBe('openai-compatible');
    expect(openaiDefaults.embedding_base_url).toBe('http://127.0.0.1:1234');
    expect(openaiDefaults.embedding_model).toBe('text-embedding-3-small');

    const openaiCustom = buildHumorCompassConfig({
      embedder: 'openai-compatible',
      embedUrl: 'http://127.0.0.1:9999',
      embedModel: 'custom-embed',
    });
    expect(openaiCustom.embedding_base_url).toBe('http://127.0.0.1:9999');
    expect(openaiCustom.embedding_model).toBe('custom-embed');

    const hash = buildHumorCompassConfig({ embedder: 'hash', inlineSchemasTopN: 0 });
    expect(hash.embedding_provider).toBe('hash');
    expect(hash.compass_inline_schemas_top_n).toBe(0);

    expect(() => buildHumorCompassConfig({ mode: 'bad' as never })).toThrow(CompassOptionError);
    expect(() => buildHumorCompassConfig({ embedder: 'bad' as never })).toThrow(CompassOptionError);
    expect(() => buildHumorCompassConfig({ provider: 'bad' as never })).toThrow(/Unknown --provider/);
    expect(() => buildHumorCompassConfig({ inlineSchemasTopN: -1 })).toThrow(/--inline-schemas/);
    expect(() => buildHumorCompassConfig({ inlineSchemasTopN: 11 })).toThrow(/--inline-schemas/);
    expect(() => buildHumorCompassConfig({ inlineSchemasTopN: 1.5 })).toThrow(/--inline-schemas/);
    expect(() => buildHumorCompassConfig({ servers: ['', ' '] })).toThrow(/at least one server ID/);
    expect(() => buildHumorCompassConfig({ servers: ['humor', 'bogus'] })).toThrow(
      /Unknown studio server/,
    );
  });

  it('builds MCP client manifests across claude, antigravity, cursor, and vscode across all 4 runners', () => {
    for (const client of COMPASS_CLIENTS) {
      for (const runner of COMPASS_RUNNERS) {
        const snippet = buildHumorCompassClientConfig({
          client,
          runner,
          configPath: '/workspace/compass_config.json',
          serverName: 'humor-compass',
        });
        const root =
          client === 'vscode'
            ? ((snippet.mcp as Record<string, unknown>).servers as Record<
                string,
                Record<string, unknown>
              >)
            : (snippet.mcpServers as Record<string, Record<string, unknown>>);
        const entry = root['humor-compass'];
        expect(entry).toBeDefined();
        if (runner === 'docker') {
          expect(entry.command).toBe('docker');
          expect(entry.args).toContain('ghcr.io/mcp-tool-shop-org/tool-compass:gateway');
        } else {
          expect(entry.args).toContain('serve');
          expect(entry.env).toEqual({ TOOL_COMPASS_CONFIG: '/workspace/compass_config.json' });
        }
      }
    }

    const defaults = buildHumorCompassClientConfig({ configPath: '   ', serverName: '   ' });
    const defaultEntry = (defaults.mcpServers as Record<string, Record<string, unknown>>)[
      'tool-compass'
    ];
    expect(defaultEntry).toBeDefined();
    expect(defaultEntry.env).toEqual({ TOOL_COMPASS_CONFIG: './compass_config.json' });

    expect(() => buildHumorCompassClientConfig({ client: 'vim' as never })).toThrow(
      /Unknown --client/,
    );
    expect(() => buildHumorCompassClientConfig({ runner: 'bunx' as never })).toThrow(
      /Unknown --runner/,
    );
  });

  it('parses and runs `sensor-humor compass`, `--version`, and `--help` in-process and via compiled binary', () => {
    expect(runCompassCliArgs(['--help'])).toEqual({
      action: 'help',
      message: COMPASS_HELP_TEXT,
      exitCode: 0,
    });
    expect(runCompassCliArgs(['-h']).action).toBe('help');

    const soloNpu = runCompassCliArgs([
      '',
      '--mode',
      'solo',
      '--embedder',
      'npu',
      '--embed-url',
      'http://127.0.0.1:11491',
      '--embed-model',
      'bge-base-en-v1.5',
      '--inline-schemas',
      '3',
      '--provider',
      'neon',
      '--local-server-path',
      '/tmp/index.js',
    ]);
    expect(soloNpu.action).toBe('compass');
    expect(soloNpu.exitCode).toBe(0);
    const parsedNpu = JSON.parse(soloNpu.message) as {
      embedding_provider: string;
      ollama_url: string;
      compass_inline_schemas_top_n: number;
      backends: { humor: { command: string; args: string[]; env: Record<string, string> } };
    };
    expect(parsedNpu.embedding_provider).toBe('ollama');
    expect(parsedNpu.ollama_url).toBe('http://127.0.0.1:11491');
    expect(parsedNpu.compass_inline_schemas_top_n).toBe(3);
    expect(parsedNpu.backends.humor.command).toBe('node');
    expect(parsedNpu.backends.humor.args).toEqual(['/tmp/index.js']);
    expect(parsedNpu.backends.humor.env).toEqual({ SENSOR_HUMOR_PROVIDER: 'neon' });

    const vscodeDocker = runCompassCliArgs([
      '--servers',
      'humor,voice',
      '--local',
      '--client',
      'vscode',
      '--runner',
      'docker',
      '--config-path',
      './my-compass.json',
      '--server-name',
      'humor-gateway',
    ]);
    expect(vscodeDocker.action).toBe('compass');
    expect(vscodeDocker.exitCode).toBe(0);
    const parsedClient = JSON.parse(vscodeDocker.message) as {
      mcp: { servers: Record<string, { command: string }> };
    };
    expect(parsedClient.mcp.servers['humor-gateway'].command).toBe('docker');

    for (const badArgs of [
      ['--unknown-flag'],
      ['--mode'],
      ['--mode', '--local'],
      ['--inline-schemas', 'abc'],
      ['--inline-schemas', '99'],
      ['--provider', 'invalid-provider'],
      ['--client', 'invalid-ide'],
    ]) {
      const errRes = runCompassCliArgs(badArgs);
      expect(errRes.action).toBe('error');
      expect(errRes.exitCode).toBe(1);
      expect(errRes.message).toContain('sensor-humor:');
    }

    // Top-level CLI router in src/index.ts
    expect(runCliSubcommand([])).toEqual({ handled: false });
    expect(runCliSubcommand(['--version'])).toEqual({
      handled: true,
      exitCode: 0,
      stdout: SERVER_VERSION,
    });
    expect(runCliSubcommand(['-v'])).toEqual({
      handled: true,
      exitCode: 0,
      stdout: SERVER_VERSION,
    });
    expect(runCliSubcommand(['-V'])).toEqual({
      handled: true,
      exitCode: 0,
      stdout: SERVER_VERSION,
    });
    expect(runCliSubcommand(['--help'])).toEqual({
      handled: true,
      exitCode: 0,
      stdout: CLI_HELP_TEXT,
    });
    expect(runCliSubcommand(['-h'])).toEqual({
      handled: true,
      exitCode: 0,
      stdout: CLI_HELP_TEXT,
    });
    const subCompassOk = runCliSubcommand(['compass', '--mode', 'jam-studio', '--embedder', 'hash']);
    expect(subCompassOk.handled).toBe(true);
    if (subCompassOk.handled) {
      expect(subCompassOk.exitCode).toBe(0);
      expect(JSON.parse(subCompassOk.stdout!).embedding_provider).toBe('hash');
    }
    const subCompassErr = runCliSubcommand(['compass', '--bad-flag']);
    expect(subCompassErr.handled).toBe(true);
    if (subCompassErr.handled) {
      expect(subCompassErr.exitCode).toBe(1);
      expect(subCompassErr.stderr).toContain('sensor-humor:');
    }

    // Real CLI subprocess checks (compiled dist/index.js when built, tsx src/index.ts pre-build)
    const binCompassStdout = execFileSync(
      process.execPath,
      cliEntryArgs(['compass', '--mode', 'creative-worlds', '--embedder', 'npu']),
      { cwd: REPO_ROOT, encoding: 'utf8', timeout: 15_000 },
    );
    const binConfig = JSON.parse(binCompassStdout) as {
      ollama_url: string;
      backends: Record<string, { args: string[] }>;
    };
    expect(binConfig.ollama_url).toBe('http://127.0.0.1:11491');
    expect(Object.keys(binConfig.backends)).toEqual([
      'humor',
      'dramaturg',
      'voice',
      'storyboard',
      'world',
      'intern',
    ]);

    const binVersion = execFileSync(process.execPath, cliEntryArgs(['--version']), {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15_000,
    }).trim();
    expect(binVersion).toBe(SERVER_VERSION);

    const binHelp = execFileSync(process.execPath, cliEntryArgs(['--help']), {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(binHelp).toContain('sensor-humor compass [options]');
  });
});
