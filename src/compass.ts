/**
 * Tool Compass (v2.6+) progressive semantic MCP gateway & client snippet builders
 * for `@mcptoolshop/sensor-humor`.
 *
 * Pure in-memory module:
 *   - Zero network egress, zero filesystem writes, zero subprocesses, and zero
 *     changes to the 12-tool MCP comedy surface.
 *   - Exact wire parity with `tool-compass` v2.6.0 (`CompassConfig.from_dict`,
 *     `embedding_provider`, `default_timeout`, `TOOL_COMPASS_CONFIG`, and
 *     `tool-compass serve`).
 */

import { resolve as resolvePath } from 'node:path';

export const COMPASS_MODES = [
  'creative-worlds',
  'jam-studio',
  'solo',
  'full-studio',
] as const;
export type CompassMode = (typeof COMPASS_MODES)[number];

export const COMPASS_EMBEDDERS = [
  'ollama',
  'npu',
  'openai-compatible',
  'hash',
] as const;
export type CompassEmbedder = (typeof COMPASS_EMBEDDERS)[number];

export const COMPASS_CLIENTS = [
  'claude',
  'antigravity',
  'cursor',
  'vscode',
] as const;
export type CompassClient = (typeof COMPASS_CLIENTS)[number];

export const COMPASS_RUNNERS = ['npx', 'uvx', 'python', 'docker'] as const;
export type CompassRunner = (typeof COMPASS_RUNNERS)[number];

export const HUMOR_COMPASS_PROVIDERS = ['ollama', 'neon', 'colab'] as const;
export type HumorCompassProvider = (typeof HUMOR_COMPASS_PROVIDERS)[number];

export const STUDIO_SERVER_IDS = [
  'humor',
  'dramaturg',
  'voice',
  'jam',
  'storyboard',
  'world',
  'intern',
  'knowledge',
  'polyglot',
] as const;
export type StudioServerId = (typeof STUDIO_SERVER_IDS)[number];

/**
 * Curated intent and domain keywords covering all 12 `sensor-humor` MCP tools
 * and all 6 inhabited comedic character personas + ComedicVoiceDirective v2.
 */
export const HUMOR_COMPASS_KEYWORDS: readonly string[] = Object.freeze([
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
  'heckle',
  'catchphrase',
  'running-gag',
  'callback',
  'dry',
  'cynic',
  'cheeky',
  'chaotic',
  'zoomer',
]);

export interface CompassStdioBackend {
  readonly type: 'stdio';
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly default_timeout: number;
  readonly description: string;
  readonly category: string;
  readonly keywords: readonly string[];
}

export interface CompassGatewayConfig {
  readonly embedding_provider: 'ollama' | 'openai-compatible' | 'hash';
  readonly ollama_url?: string;
  readonly embedding_base_url?: string;
  readonly embedding_model?: string;
  readonly embedding_query_prefix?: string;
  readonly embedding_document_prefix?: string;
  readonly default_top_k: number;
  readonly min_confidence: number;
  readonly hybrid_search: boolean;
  readonly progressive_disclosure: boolean;
  readonly compass_inline_schemas_top_n: number;
  readonly auto_sync: boolean;
  readonly backends: Readonly<Record<string, CompassStdioBackend>>;
}

export interface BuildHumorCompassConfigOptions {
  /** `creative-worlds` (default: humor + dramaturg + voice + storyboard + world + intern), `jam-studio` (humor + voice + jam), `solo` (humor only), or `full-studio` (all 9). */
  readonly mode?: CompassMode;
  /** Optional explicit server subset (`humor`, `dramaturg`, `voice`, `jam`, `storyboard`, `world`, `intern`, `knowledge`, `polyglot`). Overrides `mode` when provided. */
  readonly servers?: readonly string[];
  /** Embedding backend (`ollama`, `npu` on `127.0.0.1:11491`, `openai-compatible`, or `hash`). Default: `ollama`. */
  readonly embedder?: CompassEmbedder;
  /** Optional custom embedding endpoint URL. */
  readonly embedUrl?: string;
  /** Optional custom embedding model identifier. */
  readonly embedModel?: string;
  /** Top-N `compass()` matches that inline full JSON schemas automatically (`0..10`). Default: `2`. */
  readonly inlineSchemasTopN?: number;
  /** Optional `SENSOR_HUMOR_PROVIDER` (`ollama` | `neon` | `colab`) injected into `backends.humor.env`. */
  readonly provider?: HumorCompassProvider;
  /** Point `humor` backend at a local `dist/index.js` build instead of `npx -y @mcptoolshop/sensor-humor`. Default: `false`. */
  readonly local?: boolean;
  /** Explicit path to local `dist/index.js` when `local: true`. */
  readonly localServerPath?: string;
}

export interface BuildHumorCompassClientOptions {
  /** Target MCP client (`claude`, `antigravity`, `cursor`, or `vscode`). Default: `claude`. */
  readonly client?: CompassClient;
  /** Gateway launcher (`npx`, `uvx`, `python`, or `docker`). Default: `npx`. */
  readonly runner?: CompassRunner;
  /** Path to `compass_config.json` injected via `TOOL_COMPASS_CONFIG`. Default: `./compass_config.json`. */
  readonly configPath?: string;
  /** Server key registered in the client manifest. Default: `tool-compass`. */
  readonly serverName?: string;
}

export class CompassOptionError extends Error {
  readonly exitCode = 1;

  constructor(message: string) {
    super(message);
    this.name = 'CompassOptionError';
  }
}

export const HUMOR_COMPASS_BACKEND: CompassStdioBackend = Object.freeze({
  type: 'stdio',
  command: 'npx',
  args: Object.freeze(['-y', '@mcptoolshop/sensor-humor']),
  env: Object.freeze({}),
  default_timeout: 60.0,
  category: 'creative',
  description:
    'Sensor Humor (12 comedy & session tools across 6 inhabited characters: dry, roast, chaotic, cheeky, cynic, zoomer): writers-room sidekick reactions, comic timing punch-ups, roasts, heckles, catchphrases, running gags, forensic chain traces, and ComedicVoiceDirective v2 Piper/Kokoro SSML-lite prosody.',
  keywords: HUMOR_COMPASS_KEYWORDS,
});

function buildBackendCatalog(opts: {
  local: boolean;
  localServerPath?: string;
  provider?: HumorCompassProvider;
}): Record<StudioServerId, CompassStdioBackend> {
  const humorEnv: Record<string, string> = {};
  if (opts.provider) {
    humorEnv.SENSOR_HUMOR_PROVIDER = opts.provider;
  }

  const humorCommand = opts.local ? 'node' : HUMOR_COMPASS_BACKEND.command;
  const humorArgs = opts.local
    ? [opts.localServerPath ?? resolvePath('dist', 'index.js')]
    : [...HUMOR_COMPASS_BACKEND.args];

  return {
    humor: {
      ...HUMOR_COMPASS_BACKEND,
      command: humorCommand,
      args: humorArgs,
      env: humorEnv,
      keywords: [...HUMOR_COMPASS_KEYWORDS],
    },
    dramaturg: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@mcptoolshop/sensor-dramaturg'],
      env: {},
      default_timeout: 60.0,
      category: 'creative',
      description:
        'Sensor Dramaturg (11 C3-safe tools across 12 vertical personas for RPG, Marketing, Cinematic, and Screenplay): multi-persona subgraph critique, Active BWS variant pitching with Taste Engine canon veto, C2 inspector punch-ups, motif tracking, Cross-Domain SQLite+RRF Nexus, and Voice Soundboard + OpenTimelineIO table reads.',
      keywords: [
        'dramaturg',
        'dramaturgy',
        'writers-room',
        'critique',
        'pitch',
        'variants',
        'bws',
        'best-worst-scaling',
        'punch-up',
        'motif',
        'canon',
        'taste-engine',
        'table-read',
        'otio',
        'pacing',
        'nexus',
        'rrf',
        'storyboard',
        'quest',
        'screenplay',
        'cinematic',
        'marketing',
        'persona',
      ],
    },
    voice: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@mcptoolshop/voice-soundboard-mcp'],
      env: {},
      default_timeout: 30.0,
      category: 'voice',
      description:
        'Voice Soundboard: low-latency neural TTS table-reads, ComedicVoiceDirective v2 synthesis, dialogue cues, and -18 LUFS loudness-normalized playback.',
      keywords: [
        'tts',
        'voice',
        'speech',
        'speak',
        'dialogue',
        'soundboard',
        'prosody',
        'narrate',
      ],
    },
    jam: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '-p', '@mcptoolshop/ai-jam-sessions', 'ai-jam-sessions-mcp'],
      env: {},
      default_timeout: 60.0,
      category: 'music',
      description:
        'AI Jam Sessions (56 tools): piano, guitar & vocal synthesis, 109 annotated MIDI songs, SVG piano rolls, CQT PNG spectrograms, and BS.1770-4 LUFS audio QA.',
      keywords: [
        'music',
        'piano',
        'guitar',
        'midi',
        'soundtrack',
        'cue',
        'spectrogram',
        'lufs',
        'singing',
      ],
    },
    storyboard: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@storyboard-os/mcp'],
      env: {},
      default_timeout: 30.0,
      category: 'creative',
      description:
        'Storyboard OS (10 C3-safe tools + 4 guided prompts across RPG, Marketing, Cinematic, and Screenplay verticals): bounded subgraph inspection, validation, signals, structural diff, 12 Gold templates, C4 Handoff export, Post-C4 compilers, and contrastive patch proposals.',
      keywords: [
        'storyboard',
        'narrative',
        'quest',
        'screenplay',
        'cinematic',
        'marketing',
        'fountain',
        'fdx',
        'otio',
        'handoff',
        'patch',
      ],
    },
    world: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@world-forge/mcp'],
      env: {},
      default_timeout: 30.0,
      category: 'creative',
      description:
        'World Forge (7 pure in-memory tools): 2D/2.5D RPG world scaffolding, 89-rule schema validation, export readiness inspection, Unreal pack migration/diffing, and deterministic AI RPG Engine, Godot 4, and UE5 compilation.',
      keywords: [
        'world',
        'world-forge',
        'worldbuilding',
        'rpg',
        'dungeon',
        'godot',
        'unreal',
        'ai-rpg-engine',
        'map',
        'spawn',
      ],
    },
    intern: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', 'ollama-intern-mcp'],
      env: {},
      default_timeout: 120.0,
      category: 'analysis',
      description:
        'Ollama Intern (44 job-shaped local-LLM tools across instant/workhorse/deep/embed tiers + optional Colab Compute Units): log triage, incident/change/repo briefs & durable packs, hybrid corpus RAG, code review, and verification.',
      keywords: [
        'ollama',
        'intern',
        'local-llm',
        'delegate',
        'summarize',
        'classify',
        'extract',
        'research',
        'triage-logs',
        'corpus',
        'rag',
      ],
    },
    knowledge: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '-p', '@mcptoolshop/repo-knowledge', 'rk', 'mcp'],
      env: {},
      default_timeout: 30.0,
      category: 'search',
      description:
        'Repo Knowledge (30 tools): SQLite + FTS5 relational repository knowledge base, thesis & architecture notes, 80-control security/quality audit evidence, and dogfood intelligence.',
      keywords: [
        'repo',
        'knowledge',
        'fts5',
        'audit',
        'architecture',
        'posture',
        'findings',
        'dogfood',
        'inventory',
      ],
    },
    polyglot: {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@mcptoolshop/polyglot-mcp'],
      env: {},
      default_timeout: 180.0,
      category: 'translation',
      description:
        'Polyglot MCP: local TranslateGemma multi-language README and Markdown translation with segment-level caching and span pinning.',
      keywords: [
        'translate',
        'translation',
        'readme',
        'i18n',
        'polyglot',
        'languages',
        'markdown',
        'translategemma',
      ],
    },
  };
}

/**
 * Build a `tool-compass` v2.6+ gateway configuration object matching `CompassConfig.from_dict()`.
 */
export function buildHumorCompassConfig(
  options: BuildHumorCompassConfigOptions = {},
): CompassGatewayConfig {
  const mode = options.mode ?? 'creative-worlds';
  if (!(COMPASS_MODES as readonly string[]).includes(mode)) {
    throw new CompassOptionError(
      `Unknown compass --mode "${String(mode)}". Supported: ${COMPASS_MODES.join(', ')}.`,
    );
  }

  const embedder = options.embedder ?? 'ollama';
  if (!(COMPASS_EMBEDDERS as readonly string[]).includes(embedder)) {
    throw new CompassOptionError(
      `Unknown compass --embedder "${String(embedder)}". Supported: ${COMPASS_EMBEDDERS.join(', ')}.`,
    );
  }

  if (
    options.provider !== undefined &&
    !(HUMOR_COMPASS_PROVIDERS as readonly string[]).includes(options.provider)
  ) {
    throw new CompassOptionError(
      `Unknown --provider "${String(options.provider)}". Supported: ${HUMOR_COMPASS_PROVIDERS.join(', ')}.`,
    );
  }

  const inlineSchemasTopN = options.inlineSchemasTopN ?? 2;
  if (
    !Number.isInteger(inlineSchemasTopN) ||
    inlineSchemasTopN < 0 ||
    inlineSchemasTopN > 10
  ) {
    throw new CompassOptionError(
      `Invalid --inline-schemas "${String(inlineSchemasTopN)}". Expected an integer between 0 and 10.`,
    );
  }

  let selectedIds: StudioServerId[];
  if (options.servers !== undefined) {
    const cleaned = options.servers.map((s) => s.trim()).filter(Boolean);
    if (cleaned.length === 0) {
      throw new CompassOptionError(
        `--servers must list at least one server ID. Available: ${STUDIO_SERVER_IDS.join(', ')}.`,
      );
    }
    selectedIds = [];
    for (const raw of cleaned) {
      if (!(STUDIO_SERVER_IDS as readonly string[]).includes(raw)) {
        throw new CompassOptionError(
          `Unknown studio server "${raw}" in --servers. Available: ${STUDIO_SERVER_IDS.join(', ')}.`,
        );
      }
      const typed = raw as StudioServerId;
      if (!selectedIds.includes(typed)) {
        selectedIds.push(typed);
      }
    }
  } else if (mode === 'solo') {
    selectedIds = ['humor'];
  } else if (mode === 'jam-studio') {
    selectedIds = ['humor', 'voice', 'jam'];
  } else if (mode === 'creative-worlds') {
    selectedIds = ['humor', 'dramaturg', 'voice', 'storyboard', 'world', 'intern'];
  } else {
    selectedIds = [...STUDIO_SERVER_IDS];
  }

  const catalog = buildBackendCatalog({
    local: Boolean(options.local),
    localServerPath: options.localServerPath,
    provider: options.provider,
  });

  const backends: Record<string, CompassStdioBackend> = {};
  for (const id of selectedIds) {
    backends[id] = catalog[id];
  }

  const base = {
    default_top_k: 6,
    min_confidence: 0.25,
    hybrid_search: true,
    progressive_disclosure: true,
    compass_inline_schemas_top_n: inlineSchemasTopN,
    auto_sync: true,
    backends,
  };

  if (embedder === 'ollama') {
    return {
      embedding_provider: 'ollama',
      ollama_url: options.embedUrl ?? 'http://localhost:11434',
      embedding_model: options.embedModel ?? 'nomic-embed-text',
      ...base,
    };
  }

  if (embedder === 'npu') {
    return {
      embedding_provider: 'ollama',
      ollama_url: options.embedUrl ?? 'http://127.0.0.1:11491',
      embedding_model: options.embedModel ?? 'bge-base-en-v1.5',
      embedding_query_prefix: '',
      embedding_document_prefix: '',
      ...base,
    };
  }

  if (embedder === 'openai-compatible') {
    return {
      embedding_provider: 'openai-compatible',
      embedding_base_url: options.embedUrl ?? 'http://127.0.0.1:1234',
      embedding_model: options.embedModel ?? 'text-embedding-3-small',
      ...base,
    };
  }

  return {
    embedding_provider: 'hash',
    ...base,
  };
}

/**
 * Build an MCP client configuration snippet (`mcpServers` or VS Code `mcp.servers`)
 * launching `tool-compass serve` with `TOOL_COMPASS_CONFIG`.
 */
export function buildHumorCompassClientConfig(
  options: BuildHumorCompassClientOptions = {},
): Record<string, unknown> {
  const client = options.client ?? 'claude';
  if (!(COMPASS_CLIENTS as readonly string[]).includes(client)) {
    throw new CompassOptionError(
      `Unknown --client "${String(client)}". Supported: ${COMPASS_CLIENTS.join(', ')}.`,
    );
  }

  const runner = options.runner ?? 'npx';
  if (!(COMPASS_RUNNERS as readonly string[]).includes(runner)) {
    throw new CompassOptionError(
      `Unknown --runner "${String(runner)}". Supported: ${COMPASS_RUNNERS.join(', ')}.`,
    );
  }

  const configPath =
    options.configPath && options.configPath.trim().length > 0
      ? options.configPath.trim()
      : './compass_config.json';
  const serverName =
    options.serverName && options.serverName.trim().length > 0
      ? options.serverName.trim()
      : 'tool-compass';

  let serverEntry: Record<string, unknown>;
  if (runner === 'npx') {
    serverEntry = {
      command: 'npx',
      args: ['-y', '@mcptoolshop/tool-compass', 'serve'],
      env: { TOOL_COMPASS_CONFIG: configPath },
    };
  } else if (runner === 'uvx') {
    serverEntry = {
      command: 'uvx',
      args: ['tool-compass', 'serve'],
      env: { TOOL_COMPASS_CONFIG: configPath },
    };
  } else if (runner === 'python') {
    serverEntry = {
      command: 'tool-compass',
      args: ['serve'],
      env: { TOOL_COMPASS_CONFIG: configPath },
    };
  } else {
    serverEntry = {
      command: 'docker',
      args: [
        'run',
        '--rm',
        '-i',
        '-v',
        `${configPath}:/app/compass_config.json:ro`,
        '-e',
        'TOOL_COMPASS_CONFIG=/app/compass_config.json',
        'ghcr.io/mcp-tool-shop-org/tool-compass:gateway',
      ],
    };
  }

  const serversBlock = { [serverName]: serverEntry };
  if (client === 'vscode') {
    return { mcp: { servers: serversBlock } };
  }
  return { mcpServers: serversBlock };
}

export const buildCompassConfig = buildHumorCompassConfig;
export const buildCompassClientConfig = buildHumorCompassClientConfig;

export const COMPASS_HELP_TEXT = `Usage:
  sensor-humor compass [options]

Emit a Tool Compass (v2.6+) progressive MCP gateway manifest (or MCP client
snippet when --client is set) to stdout (printed, never written).

Options:
  --mode <creative-worlds|jam-studio|solo|full-studio>  Preset bundle (default: creative-worlds)
  --servers <id1,id2,...>                               Explicit subset (${STUDIO_SERVER_IDS.join(', ')})
  --embedder <ollama|npu|openai-compatible|hash>        Embedding backend (default: ollama; npu uses 127.0.0.1:11491)
  --embed-url <url>                                     Override embedding endpoint URL
  --embed-model <model>                                 Override embedding model name
  --inline-schemas <0..10>                              Top-N matches with inlined schemas (default: 2)
  --provider <ollama|neon|colab>                        Set SENSOR_HUMOR_PROVIDER on humor backend
  --local                                               Point humor backend at local dist/index.js
  --local-server-path <path>                            Explicit path to local index.js (implies --local)
  --client <claude|antigravity|cursor|vscode>           Emit MCP client snippet instead of gateway config
  --runner <npx|uvx|python|docker>                      Tool Compass launcher for --client (default: npx)
  --config-path <path>                                  TOOL_COMPASS_CONFIG path for --client (default: ./compass_config.json)
  --server-name <name>                                  Server key for --client (default: tool-compass)
  -h, --help                                            Show this help text and exit 0`;

/**
 * Parse `sensor-humor compass ...` flags and return `{ action, message, exitCode }`
 * without touching disk, network, or `process.exit`.
 */
export function runCompassCliArgs(argv: readonly string[]): {
  action: 'compass' | 'help' | 'error';
  message: string;
  exitCode: number;
} {
  let mode: CompassMode | undefined;
  let servers: string[] | undefined;
  let embedder: CompassEmbedder | undefined;
  let embedUrl: string | undefined;
  let embedModel: string | undefined;
  let inlineSchemasTopN: number | undefined;
  let provider: HumorCompassProvider | undefined;
  let local = false;
  let localServerPath: string | undefined;
  let client: CompassClient | undefined;
  let runner: CompassRunner | undefined;
  let configPath: string | undefined;
  let serverName: string | undefined;

  const takeValue = (flag: string, index: number): string => {
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('-')) {
      throw new CompassOptionError(`Missing value for ${flag}.`);
    }
    return next;
  };

  try {
    for (let i = 0; i < argv.length; i += 1) {
      const arg = argv[i];
      if (!arg) continue;
      if (arg === '--help' || arg === '-h') {
        return { action: 'help', message: COMPASS_HELP_TEXT, exitCode: 0 };
      }
      if (arg === '--local') {
        local = true;
      } else if (arg === '--local-server-path') {
        localServerPath = takeValue(arg, i);
        local = true;
        i += 1;
      } else if (arg === '--mode') {
        mode = takeValue(arg, i) as CompassMode;
        i += 1;
      } else if (arg === '--servers') {
        servers = takeValue(arg, i).split(',');
        i += 1;
      } else if (arg === '--embedder') {
        embedder = takeValue(arg, i) as CompassEmbedder;
        i += 1;
      } else if (arg === '--embed-url') {
        embedUrl = takeValue(arg, i);
        i += 1;
      } else if (arg === '--embed-model') {
        embedModel = takeValue(arg, i);
        i += 1;
      } else if (arg === '--inline-schemas') {
        const raw = takeValue(arg, i);
        i += 1;
        if (!/^-?\d+$/.test(raw.trim())) {
          throw new CompassOptionError(
            `Invalid --inline-schemas "${raw}". Expected an integer between 0 and 10.`,
          );
        }
        inlineSchemasTopN = Number.parseInt(raw.trim(), 10);
      } else if (arg === '--provider') {
        provider = takeValue(arg, i) as HumorCompassProvider;
        i += 1;
      } else if (arg === '--client') {
        client = takeValue(arg, i) as CompassClient;
        i += 1;
      } else if (arg === '--runner') {
        runner = takeValue(arg, i) as CompassRunner;
        i += 1;
      } else if (arg === '--config-path') {
        configPath = takeValue(arg, i);
        i += 1;
      } else if (arg === '--server-name') {
        serverName = takeValue(arg, i);
        i += 1;
      } else {
        throw new CompassOptionError(
          `unknown compass flag(s): ${arg}. Run "sensor-humor compass --help" for usage.`,
        );
      }
    }

    const gatewayConfig = buildHumorCompassConfig({
      mode,
      servers,
      embedder,
      embedUrl,
      embedModel,
      inlineSchemasTopN,
      provider,
      local,
      localServerPath,
    });

    const payload = client
      ? buildHumorCompassClientConfig({
          client,
          runner,
          configPath,
          serverName,
        })
      : gatewayConfig;

    return {
      action: 'compass',
      message: JSON.stringify(payload, null, 2),
      exitCode: 0,
    };
  } catch (err) {
    if (err instanceof CompassOptionError) {
      return {
        action: 'error',
        message: `sensor-humor: ${err.message}`,
        exitCode: err.exitCode,
      };
    }
    /* v8 ignore next */
    throw err;
  }
}
