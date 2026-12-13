---
title: Tool Reference
description: Complete API reference for all 12 sensor-humor tools
sidebar:
  order: 3
---

## mood_set

Set the active comedy character for the session, with optional showrunner stage direction, autonomy tier, and voice personality sliders.

**Input:**
- `style` (string, required) — one of: `dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`
- `direction` (string, optional) — persistent stage direction steering the character across turns (pass `""` to clear)
- `autonomy` (string, optional) — `auto` (default), `skeleton`, `guided`, or `autonomous`
- `voice_overrides` (object, optional) — `{ energy?: number, sarcasm?: number, chaos?: number }` in `[0.25, 2.0]`

## sidekick_react

Autonomous character-driven reaction to a live coding/session moment (spoken `line` + covert `subtext` + `delivery_beat` + utterance-adapted `voice` prosody).

**Input:**
- `moment` (string, required) — what just happened in the session
- `direction` (string, optional) — one-off director note for this beat
- `voice_overrides` (object, optional) — per-call `{ energy, sarcasm, chaos }` sliders

**Output:**
```json
{
  "mood": "dry",
  "description": "Deadpan, minimalist, says the obvious like devastating news",
  "voice_notes": "Flat, weary, metronomic"
}
```

## mood_get

Read the current mood and session stats.

**Input:** none

**Output:**
```json
{
  "mood": "dry",
  "description": "Deadpan, minimalist, says the obvious like devastating news",
  "session_gag_count": 3,
  "allowed_techniques": ["auto", "misdirection", "callback", "understatement"]
}
```

`allowed_techniques` is `auto` plus the overlays that are legal for the current mood. Invalid mood×technique combos are refused before the model is called.

## comic_timing

The core tool. Takes dry text and rewrites it with comedic delivery in the current mood.

**Input:**
- `text` (string, required) — the dry statement to rewrite
- `technique` (string, optional) — one of: `rule-of-three`, `misdirection`, `escalation`, `callback`, `understatement`, `auto` (default: `auto`)

**Output:**
```json
{
  "rewrite": "Forty-seven builds. A new personal record.",
  "technique_used": "understatement",
  "callback_source": null
}
```

When `technique` is `callback` and session has eligible recent bits, `callback_source` contains the text being referenced.

## roast

Affectionate burn on code, errors, ideas, or situations. Uses the verdict/label pattern.

**Input:**
- `target` (string, required) — what to roast
- `context` (string, optional) — one of: `code`, `error`, `idea`, `situation`
- `technique` (string, optional) — overlay: `rule-of-three`, `misdirection`, `escalation`, `callback`, `understatement`, `auto`. Must be valid for the current mood.

**Output:**
```json
{
  "roast": "Verdict: Monolithic state blob syndrome.",
  "severity": 4,
  "mood": "roast",
  "technique_used": "misdirection"
}
```

Severity scale: 1 = mild pattern, 5 = architectural crime.

## heckle

Short, punchy reaction. The quick jab — no config needed.

**Input:**
- `target` (string, required) — what to heckle
- `technique` (string, optional) — same overlay matrix as roast

**Output:**
```json
{
  "heckle": "var in 2026.",
  "mood": "dry",
  "technique_used": "auto"
}
```

Heckles are capped at ~20 words. They inherit the active mood.

## catchphrase_generate

Create a reusable catchphrase or recurring bit, stored in session.

**Input:**
- `context` (string, optional) — what inspired the catchphrase

**Output:**
```json
{
  "phrase": "Verdict: Bug lottery ticket.",
  "is_fresh": true
}
```

`is_fresh` is `true` on first generation, `false` when returning an existing phrase.

## catchphrase_callback

Retrieve and reuse the most-used catchphrase from the session.

**Input:** none

**Output:**
```json
{
  "phrase": "Verdict: Bug lottery ticket.",
  "use_count": 3
}
```

Returns `null` if no catchphrases exist in the session yet.

## debug_status

Dump the current session state, mood config, and voice backend. Useful for inspecting state without enabling debug env vars.

**Input:** none

**Output** (does a live, bounded backend probe — never throws):
```json
{
  "mood": "dry",
  "mood_description": "Deadpan, minimalist, says the obvious like it's devastating news",
  "voice_notes": "One flat sentence of devastating observation...",
  "turn_counter": 5,
  "recent_bits_count": 3,
  "running_gags_count": 1,
  "catchphrase_count": 1,
  "buffer_stats": { "recent_bits": 3, "max": 20, "running_gags": 1, "catchphrases": 1 },
  "catchphrases": { "Ship it and pray.": 2 },
  "voice_backend": "default (kokoro)",
  "model": "qwen2.5:7b",
  "ollama_host": "http://127.0.0.1:11434",
  "ollama_api_key_set": false,
  "timeout_ms": 30000,
  "prompt_version": "1",
  "active_prompt_key": "dry.v1",
  "prompt_fingerprint": "3fba259a39b6",
  "ollama_reachable": true,
  "model_available": true,
  "generation": { "total_calls": 12, "fallback_calls": 0, "safety_filter_fires": 0, "last_latency_ms": 380 },
  "debug": false,
  "allowed_techniques": ["auto", "misdirection", "callback", "understatement"]
}
```

Notable fields: `generation.safety_filter_fires` counts how often the safety floor substituted a line (a distinct signal from backend `fallback_calls`); `prompt_fingerprint` + `active_prompt_key` bind the *active* prompt text + model so output drift is attributable (and a silent prompt-version downgrade is visible — `active_prompt_key` is the resolved version, not the requested one); when `ollama_reachable` is `false`, an `unreachable_reason` field gives the classified cause (`connection` / `auth` / `timeout`).

## running_gag

Plant a recurring bit the sidekick can call back to later. This is the explicit seeding path for the callback mechanic — without it, `running_gags` is never populated and callbacks never fire.

**Input:** `{ setup: string, tag: string }`

**Output:**
```json
{ "tag": "deadbeef", "setup": "the deadbeef incident", "gag_count": 1, "created_turn": 4 }
```

Both `setup` and `tag` pass the terminal safety gate — a gag that trips the harsh/simile filter is refused (a stored, replayed gag must never carry a slur). A planted gag becomes a callback candidate only after `SENSOR_HUMOR_GAG_MIN_DISTANCE` turns (so the setup has time to land) and retires after `SENSOR_HUMOR_GAG_MAX_FIRES` fires — the inverted-U of humor repetition, where a running gag has a low peak. `comic_timing` with `technique: "callback"` references an eligible gag and is instructed to escalate it, never repeat it verbatim. `roast` and `heckle` accept the same overlay; a callback overlay that would replay the planted setup verbatim is retried once, then left unhonored.

## debug_chain

Return the last N per-call traces — one call reconstructs the generation pipeline for any recent output, so you can debug "why did this roast land weird?" without grepping logs.

**Input:** `{ limit?: number }` (default 10, max 10)

**Output:** an array of trace entries, newest first:
```json
[
  { "turn": 7, "tool": "roast", "mood": "roast", "input": "800-line function",
    "prompt_fingerprint": "a1b2c3d4e5f6", "retries": 0, "validators_triggered": [],
    "degraded_reason": null, "latency_ms": 812 }
]
```

The ring holds the last 10 calls and lives in memory only (never persisted). Set `SENSOR_HUMOR_FULL_TRACE=true` to additionally capture the full prompt text, raw model output, and parsed output in each entry — heavier, and off by default so raw prompt text never lands on disk.

## session_reset

Reset all session state — mood returns to `dry`, gags/bits/catchphrases/traces cleared, turn counter zeroed.

**Input:** none

**Output:**
```json
{ "reset": true, "mood": "dry", "turn_counter": 0 }
```

## Degraded output

When a tool can't return a genuine model generation it still returns a usable in-voice line, plus a machine-readable signal so a consuming agent never mistakes a fallback for a real one:

- `degraded: true`
- `degraded_reason` — a **closed enum** a consumer can branch on exhaustively: `safety-filter` (a slur/simile/meta-leak was substituted), `language` (the model code-switched out of the Latin script and an English line was substituted — a conformance degrade, not a safety one), `connection`, `timeout`, `model-not-found`, `auth`, `rate-limit`, `server`, `http`, `json-parse`, `validation`, `exhausted`, `unknown`.

A genuine generation carries **no** `degraded` flag — its absence is the positive signal. All comedy tools carry this, including `catchphrase_callback` (a safety-substituted recall is flagged, never passed off as genuine).

## Prompt stability (v1.2)

The v1 mood prompts are frozen and pinned by tests — to change one you bump to a new version (`SENSOR_HUMOR_PROMPT_VERSION=2` loads v2 prompts alongside v1, falling back to v1 per-mood). A regression scorecard guards drift: a deterministic **form + safety** golden set runs in `npm test`, and `npm run scorecard` runs the live statistical gate (per-mood conformance over N samples → a Wilson interval + three-valued PASS / FAIL / INCONCLUSIVE verdict + SPRT early-stopping). It measures structural conformance and safety, **not** "funniness."

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SENSOR_HUMOR_DEBUG` | `false` | Verbose logging of prompts, responses, and session updates |
| `SENSOR_HUMOR_MODEL` | `qwen2.5:7b` | Ollama model to use for comedy generation |
| `SENSOR_HUMOR_SCORECARD_MODEL` | _(unset)_ | Scorecard-only model pin (`npm run scorecard -- --model <id>` also works). Same-base A/B, not live per-mood routing |
| `SENSOR_HUMOR_TIMEOUT_MS` | `30000` | Per-call Ollama timeout in ms (invalid values fall back to the default) |
| `SENSOR_HUMOR_TEMPERATURE` | `0.55` | Generation temperature, clamped 0.0–2.0 (invalid values fall back to the default) |
| `SENSOR_HUMOR_PROMPT_VERSION` | `1` | Prompt set version. `dry.v2` ships as the exemplar; set `2` to load v2 prompts where they exist (other moods fall back to v1 per-mood). Malformed values fall back to v1 |
| `SENSOR_HUMOR_PERSIST` | `false` | Persist session to `~/.sensor-humor/session.json` so callbacks survive a restart (24h expiry) |
| `SENSOR_HUMOR_SESSION_DIR` | `~/.sensor-humor` | Override the directory for the persisted session file |
| `SENSOR_HUMOR_MAX_RETRIES` | `1` | Ollama generation retries on bad output, clamped 0–3 (invalid values fall back to the default) |
| `SENSOR_HUMOR_GAG_MIN_DISTANCE` | `2` | Turns before a planted `running_gag` becomes a callback candidate |
| `SENSOR_HUMOR_GAG_MAX_FIRES` | `3` | Times a running gag can fire before it retires |
| `SENSOR_HUMOR_FULL_TRACE` | `false` | `debug_chain` also captures full prompt/raw/parsed text (heavier) |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Ollama API endpoint (may point to a remote/cloud Ollama) |
| `OLLAMA_API_KEY` | _(unset)_ | Bearer token for a remote/cloud Ollama (e.g. `https://ollama.com`); sent only as an `Authorization` header, never logged |

## Session State

All tools share a single in-memory session per server instance:

- **mood** — current active mood
- **running_gags** — tagged setups with usage counts and last-used turn
- **recent_bits** — ring buffer (max 20) of recent outputs for callback eligibility
- **catchphrases** — phrase-to-count map
- **turn_counter** — incremented on every tool call

The session is in-memory by default and resets when the server stops. Set `SENSOR_HUMOR_PERSIST=true` to persist it to `~/.sensor-humor/session.json` (24h expiry) so callbacks survive a restart.

## CLI Subcommands & Tool Compass (`v2.6.0+`)

Running `sensor-humor` with no arguments starts the 12-tool MCP stdio server. The binary also exposes pure in-memory CLI helpers before MCP startup:

- `sensor-humor --version` (`-v`) — print package version (`1.7.0`) and exit `0`
- `sensor-humor --help` (`-h`) — print top-level CLI usage and exit `0`
- `sensor-humor compass [options]` — emit a Tool Compass (`v2.6.0+`) gateway JSON manifest (or MCP client snippet when `--client` is passed) to stdout:
  - `--mode <creative-worlds|jam-studio|solo|full-studio>` — preset bundle (`creative-worlds` default: `humor,voice,storyboard,world,intern`; `jam-studio`: `humor,voice,jam`; `solo`: `humor`; `full-studio`: all 8 studio servers)
  - `--servers <csv>` — explicit subset of `humor,voice,jam,storyboard,world,intern,knowledge,polyglot`
  - `--provider <ollama|neon|colab>` — sets `backends.humor.env.SENSOR_HUMOR_PROVIDER`
  - `--embedder <ollama|npu|openai-compatible|hash>` — embedding backend (`npu` targets `http://127.0.0.1:11491` with `bge-base-en-v1.5` and empty query/document prefixes)
  - `--embed-url <url>` / `--embed-model <model>` / `--inline-schemas <0..10>` (default `2`)
  - `--local` / `--local-server-path <path>` — point `humor` at local `dist/index.js`
  - `--client <claude|antigravity|cursor|vscode>` / `--runner <npx|uvx|python|docker>` / `--config-path <path>` / `--server-name <name>`

Programmatic builders `buildHumorCompassConfig` and `buildHumorCompassClientConfig` (aliased as `buildCompassConfig` / `buildCompassClientConfig`) are exported from both `@mcptoolshop/sensor-humor` and `@mcptoolshop/sensor-humor/compass`.
