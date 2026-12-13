<p align="center">
  <a href="README.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh.md">中文</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.hi.md">हिन्दी</a> | <a href="README.it.md">Italiano</a> | <a href="README.pt-BR.md">Português (BR)</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/mcp-tool-shop-org/brand/main/logos/sensor-humor/readme.png" width="400" alt="sensor-humor" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@mcptoolshop/sensor-humor"><img src="https://img.shields.io/npm/v/@mcptoolshop/sensor-humor?label=npm&color=cb3837" alt="npm version"></a>
  <a href="https://github.com/mcp-tool-shop-org/sensor-humor/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mcp-tool-shop-org/sensor-humor/ci.yml?branch=main&label=CI" alt="CI"></a>
  <a href="https://github.com/mcp-tool-shop-org/sensor-humor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License"></a>
  <a href="https://mcp-tool-shop-org.github.io/sensor-humor/"><img src="https://img.shields.io/badge/landing-page-34d399" alt="Landing Page"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/mcp-tool-shop-org/sensor-humor"><img src="https://api.scorecard.dev/projects/github.com/mcp-tool-shop-org/sensor-humor/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://www.bestpractices.dev/projects/17786"><img src="https://www.bestpractices.dev/projects/17786/badge" alt="OpenSSF Best Practices"></a>
</p>

[![M8ven Score](https://m8ven.ai/badge/mcp/mcp-tool-shop-org/sensor-humor)](https://m8ven.ai/mcp/mcp-tool-shop-org/sensor-humor?s=readme)

MCP tool that gives your LLM a persistent comedic sidekick: mood-based personality, session-aware callbacks, running gags, roasts, heckles, and catchphrases — all with voice integration via Piper TTS (prosody-controlled).

Built for developers: gentle burns on code smells, dry deadpan error messages, chaotic escalation on build fails. Never overwrites host LLM tone — distinct voice that chimes in when called.

## Features

- **6 inhabited characters (not joke-vending templates):** each mood is wired to a 5-layer Character Voice Profile (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`), rotating rhetorical devices and building longitudinal rapport across a coding session
- **Scale-aware autonomy & showrunner direction:** `SENSOR_HUMOR_AUTONOMY` (`auto` default) keeps local 7B models structurally guided while unlocking full character autonomy on **Gemini 4 Neon** and **14B+ Colab GPUs** — plus live `direction` on `mood_set` and `sidekick_react`
- **3 pluggable inference backends (zero extra npm deps):**
  - **Local Ollama (`ollama`, default):** `qwen2.5:7b` on loopback (`http://127.0.0.1:11434`)
  - **Google Gemini 4 Neon (`neon`):** drop in `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) to run `gemini-4-neon` via Google's Interactions API (`store: false` stateless privacy, `thinking_level: "low"` fast comic timing)
  - **Google Colab Compute Units (`colab`):** burn bundled Google AI / Colab Pro CUs on a warm GPU VM (`T4` default, `auto` / comma fallback like `L4,T4`, plus `A100`, `G4`) via `google-colab-cli`, with CU balance/rate guards and automatic orphan-VM teardown on exit
- **Cross-engine voice & prosody (`voice` + `voice_directive`):** every comedy output returns backward-compatible Piper ONNX VITS prosody (`voice`) **plus** a validated `ComedicVoiceDirective` v2 (`voice_directive`: 6 zero-collision Piper & Kokoro v1.0/v1.1 character voices, reciprocal setup→punchline rate envelopes, technique-aware SSML-lite micro-timing with `escapeVoiceMarkup` sanitization, and `voice_overrides` sliders) — plus optional direct localhost sidecar streaming (`SENSOR_HUMOR_SOUNDBOARD_URL` / `auto_speak`)
- **12 tools with 4-hint MCP `ToolAnnotations`:** `mood_set`/`mood_get`, `sidekick_react`, `comic_timing`, `roast`, `heckle`, `catchphrase_generate`/`catchphrase_callback`, `running_gag`, `debug_status`, `debug_chain`, `session_reset`
- **Tool Compass (`v2.6.0+`) progressive MCP gateway (`sensor-humor compass`):** pure in-memory manifest & IDE snippet builder (`creative-worlds`, `jam-studio`, `solo`, `full-studio`) collapsing `sensor-humor` alongside `voice-soundboard-mcp`, `storyboard-os`, `world-forge`, `ai-jam-sessions`, `ollama-intern-mcp`, `repo-knowledge`, and `polyglot-mcp` behind 13 progressive gateway tools (with `--embedder npu` on `127.0.0.1:11491` so GPU VRAM stays free for `qwen2.5:7b`)
- **Deterministic safety & reliability floor:** JSON schema enforcement, 6-stage homoglyph/leetspeak harsh filter, simile & language-conformance gates, circuit breaker, and a closed `degraded_reason` union

## Moods

Each mood uses a fill-in-the-blank skeleton prompt that forces the model into a predictable, high-quality shape.

- **dry** — deadpan, minimalist, painfully obvious (default)
- **roast** — affectionate pointed burns, verdict/diagnosis labels
- **cynic** — jaded, quietly vicious realism ("Of course:", "Predictably:")
- **cheeky** — playful teasing mischief ("Oh honey", "Bold move")
- **chaotic** — grounded sentence, then sudden absurd twist ("Reportedly...")
- **zoomer** — terminally online savage Gen-Z snark (reaction, jab, CAPS BLOCK, tag)

All moods inherit voice + prosody via mcp-voice-soundboard (Piper recommended).

## Requirements

- Node.js 22+
- **One inference backend:**
  - **Local Ollama (default):** Ollama running locally with `qwen2.5:7b` pulled (`ollama pull qwen2.5:7b`), **or**
  - **Google Gemini API (`neon`):** `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) for `gemini-4-neon`, **or**
  - **Google Colab Compute Units (`colab`):** `google-colab-cli` (`uv tool install google-colab-cli` on Linux, macOS, or Windows WSL) authenticated with available Compute Units
- mcp-voice-soundboard installed & running (Piper backend recommended, optional)
- @modelcontextprotocol/sdk

## Install

```bash
npm install @mcptoolshop/sensor-humor
# or install a local dev checkout
npm install /path/to/sensor-humor
```

### Docker

A container image is published to GHCR on each release. sensor-humor speaks MCP over stdio, so run it interactively and point it at a reachable Ollama:

```bash
docker run -i --rm -e OLLAMA_HOST=http://host.docker.internal:11434 \
  ghcr.io/mcp-tool-shop-org/sensor-humor:latest
```

### Configure your MCP client

Register sensor-humor as a stdio server in your client's MCP config (`claude_desktop_config.json`, Cursor, VS Code, or OpenCode):

#### Option A: Local Ollama (default, zero cloud egress)

```json
{
  "mcpServers": {
    "sensor-humor": {
      "command": "npx",
      "args": ["-y", "@mcptoolshop/sensor-humor"],
      "env": {
        "SENSOR_HUMOR_PROVIDER": "ollama",
        "SENSOR_HUMOR_MODEL": "qwen2.5:7b",
        "OLLAMA_HOST": "http://127.0.0.1:11434"
      }
    }
  }
}
```

#### Option B: Gemini 4 Neon Sidekick (Google API)

```json
{
  "mcpServers": {
    "sensor-humor": {
      "command": "npx",
      "args": ["-y", "@mcptoolshop/sensor-humor"],
      "env": {
        "SENSOR_HUMOR_PROVIDER": "neon",
        "SENSOR_HUMOR_MODEL": "gemini-4-neon",
        "GEMINI_API_KEY": "your-google-ai-studio-key"
      }
    }
  }
}
```

#### Option C: Google Colab Compute Units (`google-colab-cli`)

```json
{
  "mcpServers": {
    "sensor-humor": {
      "command": "npx",
      "args": ["-y", "@mcptoolshop/sensor-humor"],
      "env": {
        "SENSOR_HUMOR_PROVIDER": "colab",
        "SENSOR_HUMOR_COLAB_GPU": "T4",
        "SENSOR_HUMOR_MODEL": "qwen2.5:14b",
        "SENSOR_HUMOR_COLAB_MIN_BALANCE": "2.0"
      }
    }
  }
}
```

The server reads its configuration from this `env` block (or the shell that launches it) — it does **not** auto-load a `.env` file. See [`.env.example`](.env.example) for every supported variable. If you installed the package globally, use `"command": "sensor-humor"` with no `args`.

#### Option D: Multi-Server Progressive Gateway (`@mcptoolshop/tool-compass` v2.6+)

When combining `sensor-humor` with companion studio MCP servers (`voice-soundboard-mcp`, `storyboard-os`, `world-forge`, `ai-jam-sessions`, `ollama-intern-mcp`), use the built-in pure in-memory `sensor-humor compass` generator to collapse every backend behind Tool Compass progressive disclosure:

```bash
# 1. Emit gateway config (presets: creative-worlds [default], jam-studio, solo, full-studio)
npx -y @mcptoolshop/sensor-humor compass --mode creative-worlds --embedder npu > compass_config.json

# 2. Emit MCP client snippet (--client claude|antigravity|cursor|vscode, --runner npx|uvx|python|docker)
npx -y @mcptoolshop/sensor-humor compass --client claude --config-path ./compass_config.json
```

Pass `--provider <ollama|neon|colab>` to preconfigure `SENSOR_HUMOR_PROVIDER` on the `humor` backend, or `--servers humor,voice,jam` for a custom subset. Programmatic builders (`buildHumorCompassConfig`, `buildHumorCompassClientConfig`) are also exported from `@mcptoolshop/sensor-humor` and `@mcptoolshop/sensor-humor/compass`.

## Quick Start

1. Start Ollama:

```bash
ollama pull qwen2.5:7b
```

2. Start sensor-humor MCP server (stdio transport):

```bash
cd sensor-humor
SENSOR_HUMOR_DEBUG=true npm start
```

3. Start voice-soundboard (Piper mode):

```bash
cd ../mcp-voice-soundboard
VOICE_SOUNDBOARD_ENGINE=piper VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models npm start
```

4. In your MCP client (Claude Code, Cursor, etc.):
   - Add both servers
   - Test chain:

```
mood_set(style: "roast")
roast(target: "800-line god function")
```

Text roast returned. If [mcp-voice-soundboard](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) is also configured, `voice_speak(mood: "roast")` speaks it with mood-appropriate Piper prosody.

## Tools

All tools inherit current mood from session.

| Tool | Signature | Description |
|------|-----------|-------------|
| `mood_set` | `(style, direction?, autonomy?, voice_overrides?)` | Set active character mood (`dry`, `roast`, `chaotic`, `cheeky`, `cynic`, `zoomer`), optional showrunner stage direction, autonomy tier, and voice sliders |
| `mood_get` | `()` | Current mood, active direction/autonomy, rapport stage, gag count, `allowed_techniques`, and baseline `voice` |
| `sidekick_react` | `(moment, direction?, voice_overrides?)` | Autonomous character reaction to a live session moment — returns spoken `line`, covert `subtext`, chosen `device_used`, `delivery_beat`, and utterance-adapted `voice` |
| `comic_timing` | `(text, technique?, voice_overrides?)` | Rewrite with comedic delivery (rule-of-three, misdirection, escalation, callback, understatement, auto) + `voice` prosody |
| `roast` | `(target, context?, technique?, voice_overrides?)` | Affectionate burn in current mood voice, returns severity 1-5 + `voice` prosody. Optional technique overlay must be valid for the current mood. |
| `heckle` | `(target, technique?, voice_overrides?)` | Short pointed jab + `voice` prosody. Optional technique overlay, same mood×technique matrix as roast. |
| `catchphrase_generate` | `(context?)` | Create reusable bit (stored in session) + `voice` prosody |
| `catchphrase_callback` | `()` | Reuse most-used catchphrase (or null) + `voice` prosody |
| `running_gag` | `(setup, tag)` | Plant a recurring bit the sidekick can call back to later (safety-gated). Becomes a callback candidate after `SENSOR_HUMOR_GAG_MIN_DISTANCE` turns; retires after `SENSOR_HUMOR_GAG_MAX_FIRES` fires |
| `debug_status` | `()` | Live backend health (Ollama, Gemini Neon, or Colab CUs), character profile/autonomy/rapport state, fallback/rate counts, and session state |
| `debug_chain` | `(limit?)` | Last N per-call traces (tool, mood, input, prompt fingerprint, retries, validators fired, latency) — one call reconstructs the generation pipeline |
| `session_reset` | `()` | Reset all session state (mood, direction, rapport motifs, gags, bits, catchphrases, traces, turn counter) |

**Degraded output (typed, machine-branchable):** when a tool can't return a genuine model generation it returns an in-voice canned line plus `degraded: true` and a `degraded_reason` from a **closed set** a consuming agent can branch on exhaustively: `safety-filter` (a slur/simile/meta-leak was substituted) · `language` (the model code-switched out of the Latin script and an English line was substituted — a conformance degrade, not a safety one) · `connection` · `timeout` · `model-not-found` · `auth` · `rate-limit` · `server` · `http` · `json-parse` · `validation` · `exhausted` · `unknown`. A genuine generation carries **no** `degraded` flag — its absence is the positive signal. **All** comedy tools carry this, including `catchphrase_callback` (a safety-substituted recall is flagged, never passed off as a genuine one). `roast`/`heckle` also echo the active `mood`; `catchphrase_generate` returns `is_fresh` (`true` = newly minted, `false` = an existing session catchphrase reused).

Call `debug_status` for a one-call health answer: live reachability (plus `unreachable_reason` when down — `connection` vs `auth` vs `timeout`), the resolved model/host/timeout, generation stats including both `fallback_calls` (backend) **and** `safety_filter_fires` (how often the safety floor substituted a line), and a `prompt_fingerprint` + `active_prompt_key` that bind the *active* prompt text + model so output drift is attributable to a prompt-vs-model change — and a silent prompt-version downgrade (a requested v2 that fell back to v1) is visible.

## Mood Prosody (Zero-Collision Piper & Kokoro Voices)

Each mood maps to a dedicated Piper ONNX voice **and** a dedicated Kokoro v1.0/v1.1 voice (zero speaker collisions across all 6 characters, with reciprocal VITS `length_scale` ↔ Kokoro `speed` tempo polarity):

| Mood | Piper Voice | Kokoro Voice | length_scale | Kokoro speed (setup → punch) | noise_scale | noise_w_scale | volume | Character |
|------|-------------|--------------|--------------|------------------------------|-------------|---------------|--------|-----------|
| cynic | `en_US-norman-medium` | `am_michael` | 1.16 | 0.862x (`0.90x → 0.84x`) | 0.48 | 0.55 | 0.85 | Cold, unhurried, zero-surprise foreknowledge |
| dry | `en_GB-alan-medium` | `bm_george` | 1.10 | 0.909x (`0.94x → 0.88x`) | 0.45 | 0.50 | 0.90 | Flat, weary, metronomic deadpan |
| roast | `en_US-ryan-high` | `am_fenrir` | 0.98 | 1.020x (`1.02x → 0.92x`) | 0.70 | 0.82 | 1.00 | Confident affectionate authority |
| cheeky | `en_GB-cori-high` | `bf_emma` | 0.95 | 1.053x (`1.05x → 0.96x`) | 0.72 | 0.84 | 0.95 | Warm, conspiratorial, playful wink |
| zoomer | `en_US-kristin-medium` | `af_heart` | 0.84 | 1.190x (`1.22x → 1.08x`) | 0.75 | 0.88 | 1.15 | Fast, self-aware streamer velocity |
| chaotic | `en_US-lessac-high` | `af_bella` | 0.82 | 1.220x (`1.18x → 1.28x`) | 0.78 | 0.90 | 1.10 | News anchor reporting derailment as fact |

## Environment Variables

```bash
# provider & character autonomy
SENSOR_HUMOR_PROVIDER=ollama            # ollama (default) | neon (Google Gemini API) | colab (Colab Compute Units)
SENSOR_HUMOR_MODEL=qwen2.5:7b          # defaults by provider: qwen2.5:7b (ollama) | gemini-4-neon (neon) | qwen2.5:14b (colab)
SENSOR_HUMOR_AUTONOMY=auto              # auto (autonomous on neon & >=14B colab, guided on 7B) | skeleton | guided | autonomous

# Google Gemini 4 Neon (when SENSOR_HUMOR_PROVIDER=neon)
GEMINI_API_KEY=                         # Google AI Studio / Gemini API key (or GOOGLE_API_KEY)
SENSOR_HUMOR_THINKING_LEVEL=low         # low (default) | medium | high | xhigh
SENSOR_HUMOR_GEMINI_STORE=false         # false (default, zero cloud retention) | true

# Google Colab Compute Units (when SENSOR_HUMOR_PROVIDER=colab)
SENSOR_HUMOR_COLAB_GPU=T4               # T4 (default) | auto (T4,L4) | comma chain (e.g. L4,T4) | L4 | A100 | G4 | CPU
SENSOR_HUMOR_COLAB_HIGH_MEM=false       # pass --high-mem on supported cards (T4, A100, CPU)
SENSOR_HUMOR_COLAB_SESSION=sensor-humor # active Colab session name
SENSOR_HUMOR_COLAB_AUTO_START=true      # auto-provision VM if session isn't running
SENSOR_HUMOR_COLAB_STOP_ON_EXIT=true    # auto-stop self-provisioned VM on MCP shutdown
SENSOR_HUMOR_COLAB_MIN_BALANCE=1.0      # minimum CU balance required to auto-provision
SENSOR_HUMOR_COLAB_MAX_RATE=            # optional max CU/hr rate ceiling

# general & Ollama settings
SENSOR_HUMOR_DEBUG=true                 # verbose prompt/response dumps
SENSOR_HUMOR_TIMEOUT_MS=30000           # call timeout in ms (default: 30000)
SENSOR_HUMOR_TEMPERATURE=0.55           # Ollama/Colab generation temperature, clamped 0.0-2.0
SENSOR_HUMOR_PROMPT_VERSION=1           # prompt set version (dry.v2 exemplar; v1 fallback)
SENSOR_HUMOR_PERSIST=false              # persist session to ~/.sensor-humor/session.json (0700/0600, 1 MiB cap, 24h expiry)
SENSOR_HUMOR_SESSION_DIR=               # override the session directory (default: ~/.sensor-humor)
SENSOR_HUMOR_MAX_RETRIES=1              # generation retries on bad output (0-3; default: 1)
SENSOR_HUMOR_GAG_MIN_DISTANCE=2         # turns before a planted running_gag is callback-eligible
SENSOR_HUMOR_GAG_MAX_FIRES=3            # times a running gag fires before it retires
SENSOR_HUMOR_FULL_TRACE=false           # debug_chain also captures full prompt/raw/parsed text
OLLAMA_HOST=http://127.0.0.1:11434     # Ollama API host (default: http://127.0.0.1:11434)
OLLAMA_API_KEY=                         # Bearer token for remote Ollama over https:// (refuses plain http:// off-loopback)

# voice & direct localhost soundboard sidecar (optional, zero host-LLM relay hop)
SENSOR_HUMOR_MAX_CALLS_PER_MIN=60       # sliding-window cap on LLM generation calls (0 disables)
SENSOR_HUMOR_SOUNDBOARD_URL=            # e.g. http://127.0.0.1:11435/mcp for direct voice-soundboard-mcp streaming
SENSOR_HUMOR_SOUNDBOARD_TOKEN=          # Bearer token for sidecar (enforces https:// off-loopback)
SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK=true  # 2-chunk setup -> punchline cue streaming for sub-second TTFA
SENSOR_HUMOR_SOUNDBOARD_AMBIENT=false   # route sidekick_react.subtext to voice_inner_monologue
VOICE_SOUNDBOARD_ENGINE=piper           # or kokoro (default in voice-soundboard)
VOICE_SOUNDBOARD_PIPER_MODEL_DIR=/path/to/piper/models
```

## Observability & Debug

- Every tool call logs: prompt sent, raw Ollama response, parsed output, session update
- Voice: debug logs show Piper params applied per mood
- Set `SENSOR_HUMOR_DEBUG=true` to see everything

## Quality Notes

- Comedy quality comes from skeleton-based prompt engineering, not one model knob — each mood forces a predictable shape. Measure hit rate on your own model/hardware with `scripts/ab-scorecard.ts` (template in SCORECARD.md)
- Prompt-stability regression gate (v1.2): the v1 mood prompts are **frozen** (pinned by `tests/scorecard-frozen-prompts.test.ts` — to change one, bump to `v2`, never edit in place). A deterministic **form + safety** golden set + statistics run in `npm test` (no backend); `npm run scorecard` runs the live statistical drift check — per-mood hit-rate gated on a Wilson interval with a three-valued PASS / FAIL / INCONCLUSIVE verdict and SPRT early-stopping. It measures structural conformance + safety, **not** funniness (automated humor scoring is unreliable — best LLM-vs-human correlation ≈0.2)
- Simile/comparison filter: post-validation regex + retry, then a mood-voiced safe fallback if a leak persists
- Language-conformance filter: the comedy is English, so a non-Latin-script gate (a contiguous foreign-word run **or** a high non-Latin letter ratio, computed over letters only) flags code-switched output — e.g. `qwen2.5:7b` slipping into Chinese mid-line. Post-validation + one English-only retry, then an input-free English fallback with `degraded_reason: language` (a *conformance* degrade, distinct from `safety-filter`, so it does not count against the safety-filter fire counter). Detection-only — accented Latin loanwords (`café`, `résumé`), punctuation, digits, and emoji never trip it
- Harsh-language filter: a deterministic term-list regex runs as a *terminal gate* on **every** comedy tool (including catchphrases), re-checked after every retry and applied before any fallback is interpolated. The detection path de-obfuscates first — NFKC + zero-width/bidi strip + homoglyph fold + leetspeak fold + intra-word-separator strip + combining-mark strip — so the common evasions (zero-width insertion, Cyrillic/Greek look-alikes, fullwidth, `r3tard`, `re-tard`, `retárd`) can't slip a slur past the word boundary. This is a deterministic **floor**, not a guardrail — see Security & Trust for the honest ceiling
- Deterministic: JSON schema enforcement, retry on bad output, mood inheritance enforced across all tools
- Voice: Piper gives prosody separation (length/noise/volume per mood); Kokoro fallback is speed-only
- Dev-tool sidekick only. Humor is subjective; disable any mood via env or tune prompts if needed

## Security & Trust

- **Local by default** — talks to Ollama on `127.0.0.1` via HTTP. Opting into `SENSOR_HUMOR_PROVIDER=neon` connects over `https://` to Google's Interactions API (`store: false` by default); opting into `SENSOR_HUMOR_PROVIDER=colab` runs inside your authenticated Google Colab runtime via `google-colab-cli`; pointing `OLLAMA_HOST` at a remote server with `OLLAMA_API_KEY` **enforces `https://`** and fails closed on unencrypted non-loopback `http://` (unless `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` is explicitly set for a trusted private tunnel)
- **File system** — none by default. With `SENSOR_HUMOR_PERSIST=true` it reads/writes one owner-restricted file, `~/.sensor-humor/session.json` (`0700` dir / `0600` file on POSIX, 1 MiB pre-parse cap, override directory with `SENSOR_HUMOR_SESSION_DIR`), containing only your session's comedy state — no credentials. Auto-expires after 24h
- **Secrets** — none by default. `OLLAMA_API_KEY`, `GEMINI_API_KEY`, and `GOOGLE_API_KEY` are read strictly from environment variables, sent only over authenticated headers, and never logged, persisted, or echoed (`debug_status` reports only boolean presence); `colab-runtime-proxy-token` JWTs are scrubbed before stderr diagnostics
- **Indirect prompt-injection boundary** — MCP tool outputs flow into your host LLM's context window. Do **not** route untrusted third-party text (public chat, scraped web pages, untrusted issue comments) through `sensor-humor` into a privileged host agent without downstream semantic moderation
- **No telemetry** — nothing is collected or sent
- **Session state is in-memory by default** — dies when the server process stops; opt into disk persistence with `SENSOR_HUMOR_PERSIST`
- **Input sanitization** — all user-provided text is normalized and sanitized before prompt injection: Unicode NFKC fold, zero-width/bidi/format chars stripped, common homoglyphs folded to ASCII, newlines stripped, control chars removed, length capped
- **Output filtering (deterministic floor + honest ceiling)** — a base64-stored term-list regex runs as a terminal safety gate on every comedy tool (re-checked after each retry, applied before any fallback), and a caller-input fallback collapses to a static, input-free line rather than echo a banned token. The detection path de-obfuscates first, so the common evasions are defeated: zero-width/bidi insertion, homoglyphs (Cyrillic/Greek/fullwidth), leetspeak (`r3tard`), intra-word separators (`re-tard`, `r.e.t.a.r.d`), and combining diacritics (`retárd`). Dirty entries are also dropped from a tampered/legacy persisted session on load. **What it does NOT do:** it is a deterministic term-list filter, not a learned classifier — it does not defend against out-of-list/novel slur variants, single-letter spacing (`r e t a r d`), ASCII-art / spatial obfuscation, full Unicode-confusable coverage, or semantic/jailbreak-class attacks. Treat it as a best-effort floor for a local dev-humor tool, not a moderation guarantee for untrusted public input
- **Tool error shape** — runtime/tool errors return the studio Structured Error Shape (`{code, message, hint, retryable}`); note that *input-schema* validation errors (e.g. an invalid `mood`) are caught by the MCP SDK before the handler runs and surface as the SDK's standard `InvalidParams` error, not this shape

## Architecture

```
Host LLM (Claude, etc.)
  | calls tool
  v
sensor-humor MCP server (TypeScript, stdio)
  | builds mood prompt + session state
  v
Ollama (`qwen2.5:7b` local) | Gemini 4 Neon (`gemini-4-neon`) | Google Colab GPU (`qwen2.5:14b`)
  | returns JSON (schema-enforced)
  v
sensor-humor validates -> updates session -> returns to host
  | host optionally calls
  v
mcp-voice-soundboard (Piper backend)
  | maps mood -> prosody preset
  v
Piper TTS (local ONNX) -> audio
```

## Development

```bash
# build
npm run build

# watch & rebuild
npm run dev

# run tests
npm test

# run with debug
SENSOR_HUMOR_DEBUG=true npm start
```

## License

MIT

---

Built by <a href="https://mcp-tool-shop.github.io/">MCP Tool Shop</a>
