#!/usr/bin/env node

/**
 * sensor-humor MCP server entry point.
 * Registers all tools and runs via stdio transport.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { AUTONOMY_MODES, DELIVERY_BEATS, MOOD_STYLES, COMIC_TECHNIQUES, PROVIDER_KINDS, ROAST_CONTEXTS, MOOD_DESCRIPTIONS } from './types.js';
import { moodSet, moodGet } from './tools/mood.js';
import { comicTiming } from './tools/comic_timing.js';
import { roast } from './tools/roast.js';
import { heckle } from './tools/heckle.js';
import { sidekickReact } from './tools/sidekick_react.js';
import { InvalidTechniqueError, allowedTechniquesForMood } from './tools/techniques.js';
import { catchphraseGenerate, catchphraseCallback } from './tools/catchphrase.js';
import { runningGag } from './tools/running_gag.js';
import { getSession, resetSession, persistEnabled, sessionFilePath, getGagMinDistance, getGagMaxFires, fullTraceEnabled } from './session.js';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { baseSystemPrefix } from './prompts/base.js';
import { getMoodVoiceNotes, getMoodSystemPrompt, getPromptVersion, getActivePromptKey } from './prompts/loader.js';
import {
  getModel,
  getProvider,
  getOllamaHost,
  getTimeoutMs,
  getTemperature,
  getMaxRetries,
  getOllamaStats,
  isDebug,
  probeOllama,
  hasApiKey,
  hasGeminiApiKey,
  getThinkingLevel,
} from './ollama.js';
import { getColabStatusSnapshot, shutdownColabIfOwned } from './providers/colab.js';
import { getCharacterProfile } from './character/registry.js';
import { rapportStageForTurn, resolveAutonomyMode } from './character/director.js';
import { buildVoiceDirective } from './character/voice-director.js';
import { captureStatus } from './capture.js';
import {
  ToolRateLimitError,
  enforceToolRateLimit,
  getRateLimitSnapshot,
  resetToolRateLimiter,
} from './rate-limit.js';
import { getSidecarStatusSnapshot, shutdownSidecarBridge } from './voice/sidecar-bridge.js';
import { runCompassCliArgs } from './compass.js';
export {
  buildCompassClientConfig,
  buildCompassConfig,
  buildHumorCompassClientConfig,
  buildHumorCompassConfig,
  COMPASS_CLIENTS,
  COMPASS_EMBEDDERS,
  COMPASS_HELP_TEXT,
  COMPASS_MODES,
  COMPASS_RUNNERS,
  CompassOptionError,
  HUMOR_COMPASS_BACKEND,
  HUMOR_COMPASS_KEYWORDS,
  HUMOR_COMPASS_PROVIDERS,
  runCompassCliArgs,
  STUDIO_SERVER_IDS,
} from './compass.js';
export type {
  BuildHumorCompassClientOptions,
  BuildHumorCompassConfigOptions,
  CompassClient,
  CompassEmbedder,
  CompassGatewayConfig,
  CompassMode,
  CompassRunner,
  CompassStdioBackend,
  HumorCompassProvider,
  StudioServerId,
} from './compass.js';

const VoiceOverridesSchema = z
  .object({
    energy: z.number().min(0.25).max(2.0).optional().describe('Tempo + volume multiplier (1.0 = baseline, >1 faster/louder, <1 languid)'),
    sarcasm: z.number().min(0.25).max(2.0).optional().describe('Sarcastic drag + controlled F0 compression (1.0 = baseline, >1 drier/slower drag)'),
    chaos: z.number().min(0.25).max(2.0).optional().describe('Rhythm and pitch variance multiplier (1.0 = baseline, >1 looser timing)'),
  })
  .optional()
  .describe('Optional semantic voice personality sliders for Piper & Kokoro TTS prosody.');

const AutoSpeakSchema = z
  .boolean()
  .optional()
  .describe(
    'Optional per-call toggle for direct localhost voice-soundboard-mcp sidecar synthesis (overrides SENSOR_HUMOR_SOUNDBOARD_URL auto-speak).',
  );

// --- Shared MCP tool output schemas ---

const RESOLVED_AUTONOMY_MODES = ['skeleton', 'guided', 'autonomous'] as const;

const DEGRADED_REASONS = [
  'safety-filter',
  'language',
  'connection',
  'timeout',
  'model-not-found',
  'auth',
  'rate-limit',
  'server',
  'http',
  'json-parse',
  'validation',
  'exhausted',
  'unknown',
] as const;

const DegradedReasonSchema = z.enum(DEGRADED_REASONS);

const PiperProsodySchema = z.object({
  length_scale: z.number(),
  noise_scale: z.number(),
  noise_w_scale: z.number(),
  volume: z.number(),
});

const VoiceDirectionSchema = z.object({
  piper_voice: z.string(),
  kokoro_voice: z.string().optional(),
  kokoro_speed: z.number().optional(),
  character: z.string(),
  delivery_beat: z.enum(DELIVERY_BEATS),
  prosody: PiperProsodySchema,
  acting_cue: z.string(),
  spoken_text: z.string(),
});

const VoiceDirectiveSchema = z.object({
  schemaVersion: z.string(),
  mood: z.enum(MOOD_STYLES),
  plainText: z.string(),
  ssmlLiteText: z.string(),
  subtext: z.string().optional(),
  actingCue: z.string(),
  deliveryBeat: z.enum(DELIVERY_BEATS),
  sfx: z.boolean(),
  prosody: z
    .object({
      rateMultiplier: z.number(),
      punchlineRateMultiplier: z.number(),
      pitchShiftSemitones: z.number(),
      contourVariance: z.number(),
      prePunchBeatMs: z.number(),
      sliders: z
        .object({
          energy: z.number().optional(),
          sarcasm: z.number().optional(),
          chaos: z.number().optional(),
        })
        .optional(),
      engineHints: z.record(z.string(), z.unknown()).optional(),
    })
    .passthrough(),
});

const SidecarAudioReceiptSchema = z.object({
  audio_path: z.string().optional(),
  audio_paths: z.array(z.string()).optional(),
  duration_ms: z.number(),
  ttfa_ms: z.number(),
  chunks: z.number(),
  voice_used: z.string(),
  trace_id: z.string().optional(),
  subtext_emitted: z.boolean().optional(),
  degraded_audio: z.boolean().optional(),
  degraded_audio_reason: z.string().optional(),
});

const RunningGagSchema = z.object({
  setup: z.string(),
  tag: z.string(),
  used: z.number(),
  last_turn: z.number(),
  created_turn: z.number().optional(),
});

const SessionMotifSchema = z.object({
  motif: z.string(),
  count: z.number(),
  first_turn: z.number(),
  last_turn: z.number(),
});

const TraceEntrySchema = z.object({
  turn: z.number(),
  tool: z.string(),
  mood: z.enum(MOOD_STYLES),
  input: z.string(),
  output: z.string().optional(),
  prompt_fingerprint: z.string().optional(),
  retries: z.number().optional(),
  validators_triggered: z.array(z.string()),
  degraded_reason: DegradedReasonSchema.optional(),
  latency_ms: z.number().optional(),
  prompt_text: z.string().optional(),
  raw_output: z.string().optional(),
  parsed_output: z.unknown().optional(),
});

const MoodSetOutputSchema = {
  mood: z.enum(MOOD_STYLES),
  description: z.string(),
  voice_notes: z.string(),
  previous_mood: z.enum(MOOD_STYLES),
  changed: z.boolean(),
  character_direction: z.string().optional(),
  autonomy_mode: z.enum(AUTONOMY_MODES).optional(),
  voice: VoiceDirectionSchema.optional(),
  voice_directive: VoiceDirectiveSchema.optional(),
};

const MoodGetOutputSchema = {
  mood: z.enum(MOOD_STYLES),
  description: z.string(),
  session_gag_count: z.number(),
  allowed_techniques: z.array(z.enum(COMIC_TECHNIQUES)),
  character_direction: z.string().optional(),
  autonomy_mode: z.enum(AUTONOMY_MODES).optional(),
  resolved_autonomy: z.enum(RESOLVED_AUTONOMY_MODES).optional(),
  rapport_stage: z.string().optional(),
  voice: VoiceDirectionSchema.optional(),
  voice_directive: VoiceDirectiveSchema.optional(),
};

const ComicTimingOutputSchema = {
  rewrite: z.string(),
  technique_used: z.string(),
  callback_source: z.string().optional(),
  callback_honored: z.boolean().optional(),
  device_used: z.string().optional(),
  voice: VoiceDirectionSchema.optional(),
  voice_directive: VoiceDirectiveSchema.optional(),
  audio: SidecarAudioReceiptSchema.optional(),
  degraded: z.boolean().optional(),
  degraded_reason: DegradedReasonSchema.optional(),
};

const RoastOutputSchema = {
  roast: z.string(),
  severity: z.number(),
  mood: z.enum(MOOD_STYLES),
  technique_used: z.enum(COMIC_TECHNIQUES).optional(),
  callback_source: z.string().optional(),
  callback_honored: z.boolean().optional(),
  device_used: z.string().optional(),
  voice: VoiceDirectionSchema.optional(),
  voice_directive: VoiceDirectiveSchema.optional(),
  audio: SidecarAudioReceiptSchema.optional(),
  degraded: z.boolean().optional(),
  degraded_reason: DegradedReasonSchema.optional(),
};

const HeckleOutputSchema = {
  heckle: z.string(),
  mood: z.enum(MOOD_STYLES),
  technique_used: z.enum(COMIC_TECHNIQUES).optional(),
  callback_source: z.string().optional(),
  callback_honored: z.boolean().optional(),
  device_used: z.string().optional(),
  voice: VoiceDirectionSchema.optional(),
  voice_directive: VoiceDirectiveSchema.optional(),
  audio: SidecarAudioReceiptSchema.optional(),
  degraded: z.boolean().optional(),
  degraded_reason: DegradedReasonSchema.optional(),
};

const CatchphraseGenerateOutputSchema = {
  phrase: z.string(),
  is_fresh: z.boolean(),
  voice: VoiceDirectionSchema.optional(),
  voice_directive: VoiceDirectiveSchema.optional(),
  audio: SidecarAudioReceiptSchema.optional(),
  degraded: z.boolean().optional(),
  degraded_reason: DegradedReasonSchema.optional(),
};

const CatchphraseCallbackOutputSchema = {
  found: z.boolean(),
  catchphrase: z
    .object({
      phrase: z.string(),
      use_count: z.number(),
      voice: VoiceDirectionSchema.optional(),
      voice_directive: VoiceDirectiveSchema.optional(),
      degraded: z.boolean().optional(),
      degraded_reason: DegradedReasonSchema.optional(),
    })
    .nullable(),
};

const RunningGagOutputSchema = {
  tag: z.string(),
  setup: z.string(),
  gag_count: z.number(),
  created_turn: z.number(),
};

const SidekickReactOutputSchema = {
  line: z.string(),
  subtext: z.string().optional(),
  mood: z.enum(MOOD_STYLES),
  device_used: z.string(),
  delivery_beat: z.enum(DELIVERY_BEATS),
  callback_source: z.string().optional(),
  callback_honored: z.boolean().optional(),
  voice: VoiceDirectionSchema,
  voice_directive: VoiceDirectiveSchema,
  audio: SidecarAudioReceiptSchema.optional(),
  degraded: z.boolean().optional(),
  degraded_reason: DegradedReasonSchema.optional(),
};

const DebugStatusOutputSchema = {
  provider: z.enum(PROVIDER_KINDS),
  mood: z.enum(MOOD_STYLES),
  mood_description: z.string(),
  character_profile: z.object({
    id: z.string(),
    label: z.string(),
    schema: z.string(),
    core_attitude: z.string(),
  }),
  character_direction: z.string().optional(),
  autonomy_mode: z.enum(AUTONOMY_MODES),
  resolved_autonomy: z.enum(RESOLVED_AUTONOMY_MODES),
  rapport_stage: z.string(),
  recent_devices: z.array(z.string()),
  session_motifs: z.array(SessionMotifSchema),
  voice: VoiceDirectionSchema,
  voice_directive: VoiceDirectiveSchema,
  soundboard_sidecar: z.object({
    configured: z.boolean(),
    url: z.string().optional(),
    token_set: z.boolean(),
    ambient_subtext: z.boolean(),
    two_chunk_streaming: z.boolean(),
  }),
  rate_limit: z.object({
    enabled: z.boolean(),
    max_calls_per_min: z.number(),
    calls_in_last_min: z.number(),
    throttled_total: z.number(),
  }),
  allowed_techniques: z.array(z.enum(COMIC_TECHNIQUES)),
  voice_notes: z.string(),
  turn_counter: z.number(),
  recent_bits_count: z.number(),
  running_gags_count: z.number(),
  running_gags: z.array(RunningGagSchema),
  catchphrase_count: z.number(),
  buffer_stats: z.object({
    recent_bits: z.number(),
    max: z.number(),
    running_gags: z.number(),
    max_running_gags: z.number(),
    catchphrases: z.number(),
    max_catchphrases: z.number(),
    gags_evicted: z.number(),
    catchphrases_evicted: z.number(),
  }),
  catchphrases: z.record(z.string(), z.number()),
  voice_backend: z.string(),
  model: z.string(),
  ollama_host: z.string(),
  ollama_api_key_set: z.boolean(),
  gemini_api_key_set: z.boolean(),
  thinking_level: z.string().optional(),
  colab: z
    .object({
      session: z.string(),
      gpu: z.string(),
      gpu_chain: z.array(z.string()),
      active_gpu: z.string().nullable(),
      high_mem: z.boolean(),
      auto_start: z.boolean(),
      stop_on_exit: z.boolean(),
      owned_by_process: z.boolean(),
      warm_models: z.array(z.string()),
      min_balance_cu: z.number(),
      max_rate_cu_per_hr: z.number().nullable(),
      cap_cu: z.number().nullable(),
      estimated_cu_spent: z.number(),
      last_usage: z.object({
        balance_cu: z.number().nullable(),
        rate_cu_per_hr: z.number().nullable(),
        active_assignments: z.number().nullable(),
      }),
    })
    .optional(),
  timeout_ms: z.number(),
  temperature: z.number(),
  max_retries: z.number(),
  persist: z.boolean(),
  session_path: z.string(),
  gag_min_distance: z.number(),
  gag_max_fires: z.number(),
  full_trace: z.boolean(),
  prompt_version: z.string(),
  active_prompt_key: z.string(),
  prompt_fingerprint: z.string(),
  backend_reachable: z.boolean(),
  ollama_reachable: z.boolean(),
  unreachable_reason: z.string().optional(),
  model_available: z.boolean(),
  generation: z.object({
    total_calls: z.number(),
    fallback_calls: z.number(),
    safety_filter_fires: z.number(),
    fallback_rate: z.number(),
    fallback_rate_recent: z.number(),
    consecutive_fallbacks: z.number(),
    last_success_ts: z.number().optional(),
    last_fallback_reason: DegradedReasonSchema.optional(),
    last_latency_ms: z.number().optional(),
  }),
  capture: z.object({
    enabled: z.boolean(),
    target: z.string().nullable(),
    failedCount: z.number(),
    lastError: z.string().nullable(),
    lastFailedAt: z.number().nullable(),
  }),
  debug: z.boolean(),
};

const DebugChainOutputSchema = {
  count: z.number().int().nonnegative(),
  traces: z.array(TraceEntrySchema),
};

const SessionResetOutputSchema = {
  reset: z.boolean(),
  mood: z.enum(MOOD_STYLES),
  turn_counter: z.number(),
};

/** Hints keyed by error code, so a tool error tells the caller how to fix it. */
const ERROR_HINTS: Record<string, string> = {
  validation: 'Check the tool arguments against the documented schema (e.g. a valid mood, stage direction, or mood×technique combo).',
  connection: 'Ensure your inference backend is reachable (Ollama daemon running, Google Gemini API reachable, or google-colab-cli installed).',
  'model-not-found': 'The configured model is unavailable. For Ollama run `ollama pull <model>`; for Neon use `gemini-4-neon`.',
  timeout: 'The model took too long — raise SENSOR_HUMOR_TIMEOUT_MS or use a faster thinking level / model.',
  auth: 'Backend rejected credentials. Check GEMINI_API_KEY / GOOGLE_API_KEY (Neon), `colab auth` (Colab), or OLLAMA_API_KEY over https:// (remote Ollama).',
  'rate-limit': 'Rate limited or out of Colab Compute Units. Retry after a delay or check `colab usage`.',
  unknown: 'Set SENSOR_HUMOR_DEBUG=true and check stderr for detail.',
};

function classifyToolError(e: Error): string {
  // DirtyGagError: running_gag refused an unsafe/empty gag — a caller-input problem, not a backend
  // fault, so it classifies as 'validation' (the hint points the caller at the arguments).
  if (e instanceof ToolRateLimitError || e.name === 'ToolRateLimitError') return 'rate-limit';
  if (e.name === 'DirtyGagError') return 'validation';
  if (e instanceof InvalidTechniqueError || e.name === 'InvalidTechniqueError') return 'validation';
  if (e.name === 'ZodError' || /ZodError|Invalid mood|Valid moods/i.test(e.message)) return 'validation';
  if (e.name === 'ResponseError' && /not found|no such model/i.test(e.message)) return 'model-not-found';
  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET/.test(e.message)) return 'connection';
  if (/timeout/i.test(e.message)) return 'timeout';
  return 'unknown';
}

/**
 * Map any thrown error to the studio Structured Error Shape ({ code, message, hint,
 * retryable, cause? }) and return it as an MCP tool error result. The server never
 * exposes a raw stack trace — only this structured, actionable shape.
 */
function toolError(err: unknown) {
  const e = err instanceof Error ? err : new Error(String(err));
  const code = classifyToolError(e);
  const body: Record<string, unknown> = {
    code,
    message: e.message,
    hint: ERROR_HINTS[code] ?? ERROR_HINTS.unknown,
    retryable: code === 'connection' || code === 'timeout' || code === 'rate-limit',
  };
  if (process.env.SENSOR_HUMOR_DEBUG === 'true') body.cause = e.name;
  return {
    // Keep the original flat JSON text for clients that parse content[0].
    content: [{ type: 'text' as const, text: JSON.stringify(body, null, 2) }],
    structuredContent: { ok: false, error: body },
    isError: true,
  };
}

/**
 * Build the sensor-humor MCP server with every tool registered, and return it UNCONNECTED.
 * main() connects the returned server over stdio; tests connect a fresh one over an in-memory
 * transport to assert the tools/list payload. Behaviour is identical to the previous top-level
 * registration — the server is still created and all tools registered the moment main() runs.
 *
 * Every tool declares ALL FOUR explicit boolean MCP annotation hints (readOnlyHint,
 * destructiveHint, idempotentHint, openWorldHint). readOnlyHint is set true ONLY where the
 * handler and everything it calls are pure reads — zero session mutation, zero disk/dataset
 * write, zero subprocess, and (for the backend) only non-mutating liveness probes. Any tool
 * that ticks the turn counter, pushes a bit, bumps a catchphrase/gag, persists, or appends a
 * capture row is readOnlyHint:false.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: 'sensor-humor',
    version: '1.7.1',
  });

  // --- mood_set ---
  server.registerTool(
    'mood_set',
    {
      description:
        'Set the comedic character persona for this session, plus optional showrunner stage direction, autonomy tier, and voice prosody sliders.',
      inputSchema: {
        style: z.enum(MOOD_STYLES).describe(
          'The mood/character to set. Options: dry (deadpan), roast (affectionate burns), chaotic (normal-to-absurd), cheeky (playful teasing), cynic (bitter realism), zoomer (self-aware Gen-Z snark)',
        ),
        direction: z
          .string()
          .max(240)
          .optional()
          .describe(
            'Optional showrunner stage direction steering the character across turns (e.g. "personally offended by YAML configs"; pass "" to clear).',
          ),
        autonomy: z
          .enum(AUTONOMY_MODES)
          .optional()
          .describe(
            'Optional character autonomy tier: auto (scales with backend/model — autonomous on Gemini 4 Neon & >=14B Colab, guided on 7B), skeleton, guided, or autonomous.',
          ),
        voice_overrides: VoiceOverridesSchema,
      },
      outputSchema: MoodSetOutputSchema,
      annotations: {
        // Mutates session state: Session.setMood writes this.mood and calls save() (disk write when
        // SENSOR_HUMOR_PERSIST=true) — not read-only. Overwrites fields (additive update,
        // not a destructive delete). Re-setting the same mood/options yields the same state (idempotent).
        // Touches only local session state — no network/LLM — so the interaction world is closed.
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ style, direction, autonomy, voice_overrides }) => {
      try {
        const result =
          direction !== undefined || autonomy !== undefined || voice_overrides !== undefined
            ? moodSet(style, { direction, autonomy, voice_overrides })
            : moodSet(style);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- mood_get ---
  server.registerTool(
    'mood_get',
    {
      description: 'Get the current comedic mood and session stats.',
      inputSchema: {},
      outputSchema: MoodGetOutputSchema,
      annotations: {
        // Pure read: moodGet only reads session fields (mood, gag count, allowed techniques). No
        // tick/pushBit/save, no subprocess, no network. Read-only ⇒ non-destructive, idempotent,
        // and closed-world (local session only).
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        const result = moodGet();
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- comic_timing ---
  server.registerTool(
    'comic_timing',
    {
      description:
        'Rewrite dry text with comedic delivery. The money tool — takes boring text and makes it funny using the current mood voice. Supports specific comedy techniques or auto-selection.',
      inputSchema: {
        text: z.string().describe('The dry text to rewrite with comedic delivery'),
        technique: z
          .enum(COMIC_TECHNIQUES)
          .optional()
          .describe(
            'Comedy technique to use. rule-of-three, misdirection, escalation, callback (references earlier session bits), understatement, or auto (let the sidekick choose)',
          ),
        voice_overrides: VoiceOverridesSchema,
        auto_speak: AutoSpeakSchema,
      },
      outputSchema: ComicTimingOutputSchema,
      annotations: {
        // Mutates session state (tick, pushBit, honored-callback addGag, persisted save, and an
        // opt-in capture-row append) — not read-only. Additive (appends bits/gags), not destructive.
        // Non-idempotent: each call advances the turn counter and the LLM output varies. Calls the
        // external Ollama/LLM backend, so the interaction world is open.
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ text, technique, voice_overrides, auto_speak }) => {
      try {
        enforceToolRateLimit('comic_timing');
        const result =
          voice_overrides !== undefined || auto_speak !== undefined
            ? await comicTiming(text, technique ?? 'auto', voice_overrides, auto_speak)
            : await comicTiming(text, technique ?? 'auto');
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- roast ---
  server.registerTool(
    'roast',
    {
      description:
        'Deliver an affectionate burn on code, errors, ideas, or situations. Returns a severity rating 1-5. Uses verdict/diagnosis label pattern. Optional technique overlay must be valid for the current mood.',
      inputSchema: {
        target: z.string().describe('The code, error, idea, or situation to roast'),
        context: z
          .enum(ROAST_CONTEXTS)
          .optional()
          .describe('What kind of thing is being roasted: code, error, idea, or situation'),
        technique: z
          .enum(COMIC_TECHNIQUES)
          .optional()
          .describe(
            'Optional comedy-technique overlay (rule-of-three, misdirection, escalation, callback, understatement, auto). Invalid mood×technique combos are refused.',
          ),
        voice_overrides: VoiceOverridesSchema,
        auto_speak: AutoSpeakSchema,
      },
      outputSchema: RoastOutputSchema,
      annotations: {
        // Mutates session state (tick, pushBit, honored-callback addGag, persisted save, capture-row
        // append) — not read-only. Additive, not destructive. Non-idempotent: ticks the turn counter
        // and the LLM output varies per call. Calls the external Ollama/LLM backend ⇒ open world.
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ target, context, technique, voice_overrides, auto_speak }) => {
      try {
        enforceToolRateLimit('roast');
        const result =
          voice_overrides !== undefined || auto_speak !== undefined
            ? await roast(target, context ?? 'code', technique ?? 'auto', voice_overrides, auto_speak)
            : await roast(target, context ?? 'code', technique ?? 'auto');
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- heckle ---
  server.registerTool(
    'heckle',
    {
      description:
        'Quick, punchy reaction to bad code or bad ideas. Short jab — one line. Optional technique overlay must be valid for the current mood.',
      inputSchema: {
        target: z.string().describe('The thing to heckle'),
        technique: z
          .enum(COMIC_TECHNIQUES)
          .optional()
          .describe(
            'Optional comedy-technique overlay (rule-of-three, misdirection, escalation, callback, understatement, auto). Invalid mood×technique combos are refused.',
          ),
        voice_overrides: VoiceOverridesSchema,
        auto_speak: AutoSpeakSchema,
      },
      outputSchema: HeckleOutputSchema,
      annotations: {
        // Mutates session state (tick, pushBit, honored-callback addGag, persisted save, capture-row
        // append) — not read-only. Additive, not destructive. Non-idempotent: ticks the turn counter
        // and the LLM output varies per call. Calls the external Ollama/LLM backend ⇒ open world.
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ target, technique, voice_overrides, auto_speak }) => {
      try {
        enforceToolRateLimit('heckle');
        const result =
          voice_overrides !== undefined || auto_speak !== undefined
            ? await heckle(target, technique ?? 'auto', voice_overrides, auto_speak)
            : await heckle(target, technique ?? 'auto');
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- catchphrase_generate ---
  server.registerTool(
    'catchphrase_generate',
    {
      description:
        'Generate a short, reusable catchphrase or recurring bit for this session. Stored for callbacks.',
      inputSchema: {
        context: z.string().optional().describe('Optional context to inspire the catchphrase'),
        auto_speak: AutoSpeakSchema,
      },
      outputSchema: CatchphraseGenerateOutputSchema,
      annotations: {
        // Mutates session state (tick, useCatchphrase, pushBit, persisted save, capture-row append) —
        // not read-only. Additive, not destructive. Non-idempotent: ticks the turn counter and stores
        // a new phrase each call. May call the external Ollama/LLM backend (fresh generations) ⇒
        // open world.
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ context, auto_speak }) => {
      try {
        enforceToolRateLimit('catchphrase_generate');
        const result =
          auto_speak !== undefined
            ? await catchphraseGenerate(context, auto_speak)
            : await catchphraseGenerate(context);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- catchphrase_callback ---
  server.registerTool(
    'catchphrase_callback',
    {
      description:
        'Recall the most-used catchphrase from this session. Returns null if no catchphrases exist yet.',
      inputSchema: {},
      outputSchema: CatchphraseCallbackOutputSchema,
      annotations: {
        // NOT read-only despite the "recall" name: catchphraseCallback mutates the session — it bumps
        // the returned phrase's use count (useCatchphrase), pushes a bit, ticks the turn counter, and
        // persists (save()). Additive, not destructive. Non-idempotent: use_count climbs and the turn
        // counter advances on every call. No network/LLM — closed world (local session only).
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        const result = catchphraseCallback();
        if (result === null) {
          return {
            content: [{ type: 'text', text: 'null' }],
            structuredContent: { found: false, catchphrase: null },
          };
        }
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { found: true, catchphrase: result },
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- running_gag ---
  // The explicit gag-planting affordance the callback mechanic was missing (callback-revival C1).
  // Plants { setup, tag } into the session so comic_timing can later replay it as a callback once
  // the distance gate opens and until the retirement cap closes it. Grounded in explicit-affordance
  // memory research (Xiong et al. 2025; Memory Sandbox 2023; Buçinca et al. 2021) — a chosen tool
  // call, never a silent auto-write.
  server.registerTool(
    'running_gag',
    {
      description:
        'Plant a running gag for later callbacks. Provide a setup (the bit) and a short tag (the trigger word comic_timing watches for). Stored for the session; comic_timing can call it back once a couple of turns have passed, and it retires after a few fires so it never gets stale. A gag whose setup or tag trips the safety filter or is not English (non-Latin script) is refused, not stored.',
      inputSchema: {
        setup: z.string().describe('The gag itself — the recurring bit to reference later (e.g. "the deadbeef pointer that keeps haunting this build")'),
        tag: z.string().describe('A short trigger word/phrase comic_timing watches for to fire the callback (e.g. "deadbeef")'),
      },
      outputSchema: RunningGagOutputSchema,
      annotations: {
        // Mutates session state: ticks the turn counter and addGag writes the gag + persists (save()).
        // Not read-only. Additive (plants a gag), not destructive. Non-idempotent: a repeat plant of
        // the same tag bumps its used count and the turn counter advances each call. No network/LLM —
        // closed world (local session only).
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ setup, tag }) => {
      try {
        const result = runningGag(setup, tag);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- sidekick_react ---
  server.registerTool(
    'sidekick_react',
    {
      description:
        'Let the comedic sidekick react autonomously in-character to a live session moment — character-driven observation, subtext, device rotation, and utterance-adaptive TTS voice direction rather than forced joke templates.',
      inputSchema: {
        moment: z.string().describe('What just happened in the coding session (the event, diff, bug, win, or suspicious situation).'),
        direction: z
          .string()
          .max(240)
          .optional()
          .describe('Optional one-off director note for how to play this beat (e.g. "suspicious rather than celebratory").'),
        voice_overrides: VoiceOverridesSchema,
        auto_speak: AutoSpeakSchema,
      },
      outputSchema: SidekickReactOutputSchema,
      annotations: {
        // Mutates session state (tick, pushBit, recordDevice, observeInputMotifs, persisted save,
        // capture-row append) — not read-only. Additive, not destructive. Non-idempotent: ticks the
        // turn counter and LLM output varies per call. Calls the active inference backend ⇒ open world.
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ moment, direction, voice_overrides, auto_speak }) => {
      try {
        enforceToolRateLimit('sidekick_react');
        const result = await sidekickReact(moment, { direction, voice_overrides, auto_speak });
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: { ...result } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- debug_status ---
  server.registerTool(
    'debug_status',
    {
      description:
        'Dump current session state, mood config, and voice backend. Useful for debugging without env vars.',
      inputSchema: {},
      outputSchema: DebugStatusOutputSchema,
      annotations: {
        // Read-only: the handler only READS session state and derives a prompt fingerprint; it never
        // ticks, pushes a bit, persists, or writes a capture row. Its sole external call is
        // probeOllama — a non-mutating liveness probe (lists models, mutates nothing on the backend).
        // So it is read-only (non-destructive, idempotent) but reaches an external daemon ⇒ open world.
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      try {
        const session = getSession();
        // Best-effort live probe so the operator gets a one-call answer to "is the backend healthy
        // and correctly configured?" — bounded timeout, never throws.
        const probe = await probeOllama(2000);
        // Prompt fingerprint (B5 / v1.2 F4): a short stable hash binding the ACTIVE prompt text
        // (base + the resolved mood prompt) + model + temperature, so two runs' outputs can be
        // attributed to a prompt-vs-model change deterministically. active_prompt_key surfaces the
        // REAL version in effect (exposes a silent v2->v1 downgrade that prompt_version hides).
        const provider = getProvider();
        const model = getModel();
        const resolvedAutonomy = resolveAutonomyMode({
          sessionMode: session.autonomy_mode,
          provider,
          model,
        });
        const profile = getCharacterProfile(session.mood);
        const activePromptKey = getActivePromptKey(session.mood);
        const activePromptText = `${baseSystemPrefix()}\n${getMoodSystemPrompt(session.mood)}\n${getMoodVoiceNotes(session.mood)}`;
        const promptFingerprint = createHash('sha256')
          .update(`${activePromptKey}|${model}|${getTemperature()}|${activePromptText}`)
          .digest('hex')
          .slice(0, 12);
        const statusVoice = buildVoiceDirective({
          mood: session.mood,
          text: '',
          overrides: session.voice_overrides,
        });
        const status = {
          provider,
          mood: session.mood,
          mood_description: MOOD_DESCRIPTIONS[session.mood],
          character_profile: {
            id: profile.id,
            label: profile.label,
            schema: profile.schema,
            core_attitude: profile.core_attitude,
          },
          ...(session.character_direction ? { character_direction: session.character_direction } : {}),
          autonomy_mode: session.autonomy_mode,
          resolved_autonomy: resolvedAutonomy,
          rapport_stage: rapportStageForTurn(session.turn_counter).label,
          recent_devices: session.recent_devices,
          session_motifs: session.session_motifs,
          voice: statusVoice.voice,
          voice_directive: statusVoice.voice_directive,
          soundboard_sidecar: getSidecarStatusSnapshot(),
          rate_limit: getRateLimitSnapshot(),
          allowed_techniques: allowedTechniquesForMood(session.mood),
          voice_notes: getMoodVoiceNotes(session.mood),
          turn_counter: session.turn_counter,
          recent_bits_count: session.recent_bits.length,
          running_gags_count: session.running_gags.length,
          // Surface gag CONTENTS (setup/tag/used/last_turn), not just the count — the count alone
          // can't tell the operator WHICH gags are live or being called back. Capped to the most
          // recent few so a long session's full list never bloats this output.
          running_gags: session.recentGags(),
          catchphrase_count: session.catchphrases.size,
          buffer_stats: session.bufferStats(),
          catchphrases: Object.fromEntries(session.catchphrases),
          voice_backend: process.env.VOICE_SOUNDBOARD_ENGINE || 'default (kokoro)',
          model,
          ollama_host: getOllamaHost(),
          ollama_api_key_set: hasApiKey(),
          gemini_api_key_set: hasGeminiApiKey(),
          ...(provider === 'neon' ? { thinking_level: getThinkingLevel() } : {}),
          ...(provider === 'colab' ? { colab: getColabStatusSnapshot() } : {}),
          timeout_ms: getTimeoutMs(),
          temperature: getTemperature(),
          max_retries: getMaxRetries(),
          persist: persistEnabled(),
          session_path: sessionFilePath(),
          gag_min_distance: getGagMinDistance(),
          gag_max_fires: getGagMaxFires(),
          full_trace: fullTraceEnabled(),
          prompt_version: getPromptVersion(),
          active_prompt_key: activePromptKey,
          prompt_fingerprint: promptFingerprint,
          backend_reachable: probe.reachable,
          ollama_reachable: probe.reachable,
          // When unreachable, surface the already-classified cause so the operator gets a one-call
          // answer (connection vs auth vs timeout) without re-running under SENSOR_HUMOR_DEBUG. (B6)
          ...(probe.reachable ? {} : { unreachable_reason: probe.reason }),
          model_available: probe.model_available,
          generation: getOllamaStats(),
          capture: captureStatus(),
          debug: isDebug(),
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(status, null, 2) }],
          structuredContent: { ...status } as Record<string, unknown>,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- debug_chain ---
  // Forensic observability (ROADMAP v2.0 "Chain Trace Tool"): return the last N per-call traces so a
  // dev can reconstruct the generation pipeline for a recent comedy output in ONE tool call instead
  // of grepping logs. Each comedy tool records a trace via session.recordTrace; getTraces returns
  // them newest-first, bounded to the ring depth. SENSOR_HUMOR_FULL_TRACE=true adds prompt/raw/parsed
  // to each entry (default off, to bound size).
  server.registerTool(
    'debug_chain',
    {
      description:
        'Dump the forensic trace ring: the last N comedy-tool calls with turn, tool, mood, input, prompt fingerprint, retries, validators triggered, degraded reason, and latency. Use to debug "why did this roast land weird?" in one call. Set SENSOR_HUMOR_FULL_TRACE=true to also capture full prompt text + raw model output + parsed output per entry.',
      inputSchema: {
        limit: z
          .number()
          .int()
          .positive()
          .max(10)
          .optional()
          .describe('How many recent traces to return, newest first (1-10). Defaults to 10 (the full ring).'),
      },
      outputSchema: DebugChainOutputSchema,
      annotations: {
        // Pure read: getTraces returns a reversed shallow COPY of the in-memory trace ring and mutates
        // nothing (no tick/save/network). Read-only ⇒ non-destructive, idempotent, and closed-world
        // (reads local in-memory traces only).
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ limit }) => {
      try {
        const session = getSession();
        // getTraces clamps internally too; the schema already bounds 1-10 for a well-formed caller.
        const traces = session.getTraces(limit ?? 10);
        return {
          content: [{ type: 'text', text: JSON.stringify(traces, null, 2) }],
          structuredContent: { count: traces.length, traces },
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  // --- session_reset ---
  server.registerTool(
    'session_reset',
    {
      description:
        'Reset all session state: mood returns to dry, gags/bits/catchphrases cleared, turn counter reset. Use when starting a new topic or comedy session.',
      inputSchema: {},
      outputSchema: SessionResetOutputSchema,
      annotations: {
        // Mutates and DESTROYS session state: resetSession discards all running gags, bits, and
        // catchphrases, resets mood + turn counter, and persists the empty state (save()). Not
        // read-only, and destructive (it clears accumulated state, not an additive update).
        // Idempotent: resetting an already-reset session lands the same fresh state. No network/LLM —
        // closed world (local session only).
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        resetToolRateLimiter();
        const session = resetSession();
        const result = { reset: true, mood: session.mood, turn_counter: session.turn_counter };
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  return server;
}

// --- Backend health check (non-blocking) ---
async function checkOllamaHealth(): Promise<void> {
  const provider = getProvider();
  const probe = await probeOllama();
  if (!probe.reachable) {
    if (provider === 'neon') {
      console.error(
        `[sensor-humor] WARNING: Google Gemini API not reachable (${probe.reason ?? 'connection'}). ` +
          `Set GEMINI_API_KEY (or GOOGLE_API_KEY) to use Neon (${probe.model}) as your sidekick. Tools will use fallbacks until available.`,
      );
      return;
    }
    if (provider === 'colab') {
      console.error(
        `[sensor-humor] WARNING: Google Colab runtime not reachable (${probe.reason ?? 'connection'}). ` +
          `Ensure google-colab-cli (\`colab\`) is installed, authenticated, and has Compute Units. Tools will use fallbacks until available.`,
      );
      return;
    }
    // Distinguish the AUTH case: an unreachable-due-to-auth backend is a wrong/missing key, not a
    // down daemon — the fix is OLLAMA_API_KEY, not "start ollama". Naming it here saves the operator
    // a wrong debugging path. Mirrors ERROR_HINTS.auth.
    if (probe.reason === 'auth') {
      console.error(
        `[sensor-humor] WARNING: Ollama rejected the request at ${getOllamaHost()} (auth). ` +
          `Set OLLAMA_API_KEY for this remote/cloud host (over https://). Tools will use fallbacks until it's fixed.`,
      );
      return;
    }
    console.error(
      `[sensor-humor] WARNING: Ollama not reachable at ${getOllamaHost()}. Tools will use fallbacks until available.`,
    );
    return;
  }
  if (!probe.model_available) {
    if (provider === 'neon') {
      console.error(
        `[sensor-humor] WARNING: Gemini model "${probe.model}" is unavailable. Set SENSOR_HUMOR_MODEL=gemini-4-neon.`,
      );
      return;
    }
    if (provider === 'colab') {
      console.error(
        `[sensor-humor] WARNING: Colab session cannot provision "${probe.model}" (check \`colab usage\` Compute Unit balance).`,
      );
      return;
    }
    // The #1 fresh-install failure: daemon up, model not pulled. Name the exact fix.
    console.error(
      `[sensor-humor] WARNING: model "${probe.model}" is not pulled. Tools will use fallbacks. Run: ollama pull ${probe.model}`,
    );
    return;
  }
  console.error(`[sensor-humor] Backend verified (${provider}: ${probe.model})`);
}

export const SERVER_VERSION = '1.7.1';

export const CLI_HELP_TEXT = `Usage:
  sensor-humor                       Start the MCP comedy sidekick server over stdio
  sensor-humor compass [options]     Emit Tool Compass (v2.6+) gateway or client JSON
  sensor-humor --version | -v | -V   Print package version and exit 0
  sensor-humor --help | -h           Print this help text and exit 0

Environment:
  Provider & Model:
    SENSOR_HUMOR_PROVIDER              ollama (default) | neon (gemini/google) | colab
    SENSOR_HUMOR_MODEL                 Model ID (defaults: qwen2.5:7b, gemini-4-neon, qwen2.5:14b)
    SENSOR_HUMOR_AUTONOMY              auto (default) | skeleton | guided | autonomous
    SENSOR_HUMOR_TEMPERATURE           Sampling temperature 0.0-2.0 for Ollama/Colab (default: 0.55)
    SENSOR_HUMOR_TIMEOUT_MS            Inference timeout in ms (default: 30000)
    SENSOR_HUMOR_MAX_RETRIES           Retry budget 0-3 on bad output/transient error (default: 1)
    SENSOR_HUMOR_PROMPT_VERSION        Mood prompt version integer (default: 1, falls back to v1)
    SENSOR_HUMOR_MAX_CALLS_PER_MIN     Rate cap per 60s for LLM tools, 0-600 (default: 60; 0 disables)
    SENSOR_HUMOR_ALLOW_INSECURE_HTTP   Set "true" to permit http:// with tokens off-loopback
    OLLAMA_HOST / OLLAMA_API_KEY       Ollama endpoint (default: http://127.0.0.1:11434) & Bearer key
    GEMINI_API_KEY / GOOGLE_API_KEY    Google Gemini API key when SENSOR_HUMOR_PROVIDER=neon
    SENSOR_HUMOR_THINKING_LEVEL        Neon thinking level: low (default) | medium | high | xhigh
    SENSOR_HUMOR_GEMINI_BASE_URL       Override Gemini API base URL
    SENSOR_HUMOR_GEMINI_STORE          Set "true" to opt into Gemini interaction storage (default: false)
    SENSOR_HUMOR_COLAB_GPU             Colab GPU card/chain (default: T4; e.g. auto, L4,T4)
    SENSOR_HUMOR_COLAB_HIGH_MEM        Set "true" for --high-mem Colab VM shape (default: false)
    SENSOR_HUMOR_COLAB_SESSION         Colab session name (default: sensor-humor)
    SENSOR_HUMOR_COLAB_AUTO_START      Auto-provision Colab VM (default: true; false/0 disables)
    SENSOR_HUMOR_COLAB_STOP_ON_EXIT    Auto-stop owned Colab VM on exit (default: true; false/0 disables)
    SENSOR_HUMOR_COLAB_MIN_BALANCE     Minimum Colab Compute Units floor (default: 1.0)
    SENSOR_HUMOR_COLAB_MAX_RATE        Optional max Colab CU/hr ceiling before provisioning
    SENSOR_HUMOR_COLAB_CAP_CU          Optional max Colab CU spend cap per session
    SENSOR_HUMOR_COLAB_WALL_MS         Optional Colab session wall-clock limit in ms (>=1000)
    SENSOR_HUMOR_COLAB_BIN             Optional explicit path to the colab CLI binary

  Session, Tracing & Capture:
    SENSOR_HUMOR_PERSIST               Set "true" to persist session state across restarts (24h expiry)
    SENSOR_HUMOR_SESSION_DIR           Session storage directory (default: ~/.sensor-humor)
    SENSOR_HUMOR_GAG_MIN_DISTANCE      Min turns before a planted running_gag fires, 0-20 (default: 2)
    SENSOR_HUMOR_GAG_MAX_FIRES         Max callback fires before gag retires, 1-10 (default: 3)
    SENSOR_HUMOR_DEBUG                 Set "true" for verbose prompt/response logging on stderr
    SENSOR_HUMOR_FULL_TRACE            Set "true" to include full prompts/raw text in debug_chain
    SENSOR_HUMOR_CAPTURE               Opt-in JSONL path to record comedy dataset rows
    SENSOR_HUMOR_CAPTURE_SOURCE        Dataset source tag: user_input (default) | synthetic

  Voice Soundboard Sidecar:
    SENSOR_HUMOR_SOUNDBOARD_URL        Localhost voice-soundboard-mcp HTTP URL (auto-speak)
    SENSOR_HUMOR_SOUNDBOARD_TOKEN      Optional Bearer token (requires https:// off-loopback)
    SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK  Two-chunk setup -> punchline cues (default: true; false disables)
    SENSOR_HUMOR_SOUNDBOARD_AMBIENT    Set "true" to route sidekick subtext to voice_inner_monologue
    SENSOR_HUMOR_SOUNDBOARD_TIMEOUT_MS Sidecar synthesis timeout in ms, 500-60000 (default: 12000)
    VOICE_SOUNDBOARD_ENGINE            Voice engine label shown in debug_status (default: kokoro)

Run "sensor-humor compass --help" for Tool Compass options.`;

export function runCliSubcommand(
  argv: readonly string[],
): { handled: true; exitCode: number; stdout?: string; stderr?: string } | { handled: false } {
  if (argv[0] === 'compass') {
    const res = runCompassCliArgs(argv.slice(1));
    return res.exitCode === 0
      ? { handled: true, exitCode: 0, stdout: res.message }
      : { handled: true, exitCode: res.exitCode, stderr: res.message };
  }

  const normalizedArgs: string[] = [];
  let afterSeparator = false;
  for (const arg of argv) {
    if (!afterSeparator && arg === '--') {
      afterSeparator = true;
      normalizedArgs.push(arg);
    } else if (!afterSeparator && arg === '-V') {
      normalizedArgs.push('--version');
    } else {
      normalizedArgs.push(arg);
    }
  }

  let values: { version?: boolean; help?: boolean };
  try {
    const parsed = parseArgs({
      args: normalizedArgs,
      options: {
        version: { type: 'boolean', short: 'v' },
        help: { type: 'boolean', short: 'h' },
      },
      strict: true,
      allowPositionals: false,
    });
    values = parsed.values;
  } catch (err) {
    const detail = err instanceof Error ? err.message.replace(/\.+$/, '') : String(err);
    return {
      handled: true,
      exitCode: 2,
      stderr: `[sensor-humor] ${detail}. Run "sensor-humor --help" for usage.`,
    };
  }

  if (values.help) {
    return { handled: true, exitCode: 0, stdout: CLI_HELP_TEXT };
  }
  if (values.version) {
    return { handled: true, exitCode: 0, stdout: SERVER_VERSION };
  }
  return { handled: false };
}

export interface StdioLifecycleOptions {
  server: Pick<McpServer, 'close'>;
  transport: { onclose?: (() => void) | undefined };
  stdin?: NodeJS.EventEmitter & { readableEnded?: boolean; destroyed?: boolean };
  proc?: Pick<NodeJS.Process, 'on' | 'off' | 'exit'>;
  onShutdownSidecar?: () => Promise<void>;
  onShutdownColab?: (timeoutMs?: number) => Promise<boolean>;
  hardExitMs?: number;
  exitOnComplete?: boolean;
  log?: (message: string) => void;
}

export interface StdioLifecycleHandle {
  shutdown: () => Promise<void>;
  detach: () => void;
}

/**
 * Wire idempotent stdio EOF (`transport.onclose`, `stdin` `end`/`close`) and signal
 * (`SIGINT`, `SIGTERM`) teardown so closing an MCP host cleanly shuts down the sidecar
 * bridge, stops any self-owned Colab VM, and closes the MCP server exactly once within
 * a bounded `.unref()` hard-exit timeout. Never writes diagnostics to `process.stdout`.
 */
export function attachStdioLifecycle(options: StdioLifecycleOptions): StdioLifecycleHandle {
  const {
    server,
    transport,
    stdin = process.stdin,
    proc = process,
    onShutdownSidecar = shutdownSidecarBridge,
    onShutdownColab = shutdownColabIfOwned,
    hardExitMs = 4000,
    exitOnComplete = true,
    log = (message: string) => console.error(message),
  } = options;

  let shutdownPromise: Promise<void> | null = null;
  let detached = false;
  const prevOnClose = transport.onclose;

  const detach = (): void => {
    if (detached) return;
    detached = true;
    stdin.off('end', onStdinEnd);
    stdin.off('close', onStdinClose);
    proc.off('SIGINT', onSignal);
    proc.off('SIGTERM', onSignal);
    if (transport.onclose === handleTransportClose) {
      transport.onclose = prevOnClose;
    }
  };

  const shutdown = (): Promise<void> => {
    if (shutdownPromise) return shutdownPromise;
    detach();
    log('[sensor-humor] Shutting down...');

    let hardExitTimer: ReturnType<typeof setTimeout> | undefined;
    if (exitOnComplete) {
      hardExitTimer = setTimeout(() => proc.exit(0), hardExitMs);
      hardExitTimer.unref?.();
    }

    shutdownPromise = (async () => {
      try {
        await onShutdownSidecar().catch(() => undefined);
        await onShutdownColab(3000).catch(() => false);
        try {
          await server.close();
        } catch {
          // Already closing / not connected — we're exiting regardless.
        }
      } finally {
        if (hardExitTimer !== undefined) {
          clearTimeout(hardExitTimer);
        }
        if (exitOnComplete) {
          proc.exit(0);
        }
      }
    })();

    return shutdownPromise;
  };

  const onStdinEnd = (): void => {
    void shutdown();
  };
  const onStdinClose = (): void => {
    void shutdown();
  };
  const onSignal = (): void => {
    void shutdown();
  };
  const handleTransportClose = (): void => {
    prevOnClose?.();
    void shutdown();
  };

  transport.onclose = handleTransportClose;
  stdin.on('end', onStdinEnd);
  stdin.on('close', onStdinClose);
  proc.on('SIGINT', onSignal);
  proc.on('SIGTERM', onSignal);

  if (stdin.readableEnded || stdin.destroyed) {
    void shutdown();
  }

  return { shutdown, detach };
}

/**
 * Symlink-safe check for whether this module is the directly executed CLI entrypoint
 * (rather than imported as a library or in tests). Case-insensitive on Windows and
 * returns `false` safely when `process.argv[1]` is absent or unresolvable.
 */
export function isDirectExecution(
  argv1: string | undefined = process.argv[1],
  moduleUrl: string = import.meta.url,
  platform: NodeJS.Platform = process.platform,
): boolean {
  if (!argv1) return false;
  try {
    const entryPath = realpathSync(argv1);
    const modulePath = realpathSync(fileURLToPath(moduleUrl));
    if (platform === 'win32') {
      return entryPath.toLowerCase() === modulePath.toLowerCase();
    }
    return entryPath === modulePath;
  } catch {
    return false;
  }
}

// --- Start server ---
async function main() {
  const cli = runCliSubcommand(process.argv.slice(2));
  if (cli.handled) {
    if (cli.stdout !== undefined) console.log(cli.stdout);
    if (cli.stderr !== undefined) console.error(cli.stderr);
    process.exit(cli.exitCode);
  }

  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[sensor-humor] MCP server v1.7.1 running on stdio');

  // Fire-and-forget health check
  void checkOllamaHealth().catch(() => undefined);

  // Graceful, idempotent shutdown on stdio EOF, transport close, SIGINT, and SIGTERM. (BK-06)
  attachStdioLifecycle({ server, transport });
}

/* v8 ignore start */
if (isDirectExecution()) {
  main().catch((err) => {
    console.error('[sensor-humor] Fatal error:', err);
    process.exit(1);
  });
}
/* v8 ignore stop */
