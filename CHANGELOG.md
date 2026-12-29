# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.7.1] - 2026-12-29

### Security
- **Strict IPv4 Loopback Check in Sidecar Bridge (`#43`):** Replaced the raw `127.` prefix check in `src/voice/sidecar-bridge.ts` (`isLoopbackHostname`) with `node:net` `isIPv4(h) && h.startsWith('127.')` alongside exact `localhost` / `::1` / `0:0:0:0:0:0:0:1`, refusing cleartext `SENSOR_HUMOR_SOUNDBOARD_TOKEN` transmission to non-loopback domains such as `127.example.com`.
- **Site Dependency Security Overrides (`#44`):** Overrode transitive `css-what`, `domutils`, and `postcss-selector-parser` in `site/package.json` (`0` vulnerabilities under `npm audit --audit-level=high`).

### Fixed & Changed
- **Side-Effect-Free Imports, Stdio Lifecycle, Strict `parseArgs`, `registerTool` & `runningGag` Tick (`#45`):** Guarded `main()` behind a symlink-safe `isDirectExecution()` check, wired idempotent `attachStdioLifecycle()` teardown (`shutdownSidecarBridge`, `shutdownColabIfOwned(3000)`, `server.close()`) onto `transport.onclose`, `stdin` EOF, `SIGINT`, and `SIGTERM`, migrated CLI parsing to strict `node:util` `parseArgs` with documented `SENSOR_HUMOR_*` help, migrated all 12 MCP tools from deprecated `server.tool()` to `server.registerTool()`, deferred `session.tick()` in `runningGag()` until after `DirtyGagError` validation, and synced `src/compass.ts` with `sensor-dramaturg` (`11` tools, `60.0s` timeout) and `storyboard-os` (`10` tools).
- **Sidecar Token Rotation Caching, Chunk-1 Metadata Preservation & Cast Removal (`#43`):** Keyed `cachedClientKey` by SHA-256 token digest so token rotation reconnects cleanly, preserved chunk-1 audio metadata on chunk-2 failure/timeout, removed all three `as unknown as` casts in `src/voice/sidecar-bridge.ts`, and added comprehensive offline sidecar tests (`100%` line coverage on `sidecar-bridge.ts`).
- **Trimmed npm Tarball & Blocking Coverage Gates (`#44`):** Relocated runtime capture schema to `src/capture-schema.ts`, excluded offline `src/dataset/` and `src/scorecard/` from `tsconfig.build.json` and guarded both in `scripts/check-pack.mjs` (shrinking npm tarball from `191.3 KiB` / 122 files to `172.3 KiB` / 90 files), added offline safety (`sidekick-react-safety.test.ts`, `100%` lines) and Ollama judge (`ollama-judge.test.ts`, `100%` lines) test suites, configured blocking Vitest V8 coverage thresholds, and enabled blocking Codecov patch checks.

## [1.7.0] - 2026-12-13

### Added
- **Tool Compass (`v2.6.0+`) Progressive MCP Gateway & Client Generator (`src/compass.ts`, `sensor-humor compass`):** Added pure in-memory `buildHumorCompassConfig` / `buildHumorCompassClientConfig` library exports (`@mcptoolshop/sensor-humor` and `@mcptoolshop/sensor-humor/compass`) plus `sensor-humor compass`, `--version`, and `--help` CLI subcommands without changing the 12-tool MCP comedy surface. Supports `--mode <creative-worlds|jam-studio|solo|full-studio>` (default `creative-worlds`) and `--servers <csv>` across all 8 studio MCP servers (`humor`, `voice`, `jam`, `storyboard`, `world`, `intern`, `knowledge`, `polyglot`), `--provider <ollama|neon|colab>` forwarding (`SENSOR_HUMOR_PROVIDER`), `--embedder <ollama|npu|openai-compatible|hash>` (including Intel AI Boost NPU on `127.0.0.1:11491`), and MCP client snippets (`--client <claude|antigravity|cursor|vscode>` x `--runner <npx|uvx|python|docker>`).

## [1.6.0] - 2026-12-12

### Added
- **Cross-Engine `ComedicVoiceDirective` v2 (`@mcptoolshop/voice-soundboard-core@^1.2.0`):** Every comedy response (`mood_set`, `mood_get`, `comic_timing`, `roast`, `heckle`, `sidekick_react`, `catchphrase_generate`, `catchphrase_callback`, `debug_status`) now emits a validated `voice_directive` (`schemaVersion: "comedic-voice-directive/v2"`) alongside backward-compatible `voice`, pairing zero-collision Piper ONNX checkpoints with top-grade Kokoro v1.0/v1.1 voices (`dry -> en_GB-alan-medium / bm_george`, `roast -> en_US-ryan-high / am_fenrir`, `chaotic -> en_US-lessac-high / af_bella`, `cheeky -> en_GB-cori-high / bf_emma`, `cynic -> en_US-norman-medium / am_michael`, `zoomer -> en_US-kristin-medium / af_heart`) and reciprocal VITS <-> Kokoro setup->punchline speed envelopes.
- **Technique-Aware SSML-Lite Micro-Timing Compiler (`src/character/ssml-compiler.ts`):** Neutralizes untrusted caller/LLM `<>{}[]` markup via `escapeVoiceMarkup` before compiling technique- and beat-specific SSML-lite (`rule-of-three` `220ms`/`520ms` breaks + Item 3 `<prosody rate="90%"><emphasis level="strong">`, `misdirection` `450ms` pivot + deadpan/sarcastic drop, `understatement` `>=550ms` dry pause with `sfx: false`, `escalation` clause acceleration + `180ms` snap breaks, `callback` `320ms` recognition beat, and `the-tell` turn pauses) pre-validated against `SHIP_LIMITS`.
- **Opt-In Direct Localhost Soundboard Sidecar Bridge (`src/voice/sidecar-bridge.ts`):** Configure `SENSOR_HUMOR_SOUNDBOARD_URL` (e.g. `http://127.0.0.1:11435/mcp`, optional `SENSOR_HUMOR_SOUNDBOARD_TOKEN`) or pass `auto_speak: true` to dispatch directives straight to `voice-soundboard-mcp` without a ~850 ms host-LLM relay turn, supporting 2-chunk setup->punchline cue streaming (`ttfa_ms` receipt) and routing `sidekick_react.subtext` to `voice_inner_monologue` when `SENSOR_HUMOR_SOUNDBOARD_AMBIENT=true`.

### Security & Prosody Hardening
- **Empirical VITS Clarity Clamps & Sarcasm Compression:** Tightened Piper VITS clamps to `noise_scale in [0.35, 0.78]` and `noise_w_scale in [0.40, 0.90]` to prevent liquid-consonant smearing at extreme slider settings, and updated `sarcasm > 1.0` on deadpan/suppressed profiles (`dry`, `cynic`) to compress both pitch and duration variance while lengthening syllable duration.
- **Persisted Session PII Scrubbing & Sliding-Window Tool Rate Guard:** Applied `redactSensitive` before serializing gags, bits, catchphrases, stage direction, and motifs to `~/.sensor-humor/session.json`, enforced `https://` for non-loopback `SENSOR_HUMOR_SOUNDBOARD_TOKEN`, and added a sliding-window MCP generation rate limiter (`SENSOR_HUMOR_MAX_CALLS_PER_MIN`, default `60`, `0` disables).

## [1.5.0] - 2026-12-11

### Changed
- **Shared `@mcptoolshop/colab-compute@^0.1.0` transport:** Slimmed `src/providers/colab.ts` (~240 lines smaller) onto the studio-wide `@mcptoolshop/colab-compute` library (`ColabSessionManager` + `ColabOllamaClient`), inheriting randomized 64-bit nonce sentinel framing, 3-stop-reason `SENSOR_HUMOR_COLAB_CAP_CU` / `SENSOR_HUMOR_COLAB_WALL_MS` budget guards, verified GPU/TPU card catalog, and shared secret redaction while preserving 100% env-var and tool compatibility.

## [1.4.1] - 2026-12-11

### Fixed
- **Colab Compute Units default & capacity fallback (`#37`):** Switched `DEFAULT_COLAB_GPU` from `L4` to consistently available **`T4`** (`16 GB` VRAM, fits `qwen2.5:14b`), added `SENSOR_HUMOR_COLAB_GPU=auto` (`['T4', 'L4']`) and comma-separated fallback chains (`L4,T4`) that step cleanly across capacity/503/412 failures while aborting immediately on `401`/`403` auth errors, guarded `--high-mem` on Standard-only GPUs (`L4`/`G4`), and exposed `gpu_chain` + `active_gpu` in `debug_status`.

## [1.4.0] - 2026-12-11

### Added
- **Neon sidekick provider (`SENSOR_HUMOR_PROVIDER=neon`)** — run `gemini-4-neon` (or any Gemini 4 / hosted Gemma 4 model) as your comedic sidekick via Google's Interactions API (`GEMINI_API_KEY` or `GOOGLE_API_KEY`) with zero extra npm dependencies, `store: false` stateless privacy by default, `thinking_level: "low"` snappy timing, and structured JSON output.
- **Google Colab Compute Units provider (`SENSOR_HUMOR_PROVIDER=colab`)** — spend bundled Google AI / Colab Pro Compute Units on a warm GPU VM (`L4` default, `T4`, `A100`, `G4`, `H100`) via `google-colab-cli` (Linux, macOS, and Windows WSL). Includes `colab usage` CU balance/rate preflight caps, persistent in-VM `ollama serve` (`qwen2.5:14b` default), proxy-token redaction, and an orphan-VM `colab stop` compensator on server shutdown.
- **Live 5-layer Character Acting Director, Autonomy & `sidekick_react` (12th tool)** — wires all six validated `comedic-moods-voice/v0.5` profiles (`Psyche`, `Theme`, `Rhetoric`, `Delivery`, `Stance`, `the_tell`) into live generation with scale-aware autonomy (`autonomous` on Gemini 4 Neon and `>=14B` Colab models, `guided` on local 7B), rhetorical-device drift suppression, longitudinal session rapport/motifs, showrunner `direction` on `mood_set`, and `sidekick_react` (spoken `line` + covert `subtext` + `delivery_beat`).
- **Utterance-adaptive Voice Prosody & Personality Sliders (`voice`)** — every comedy response now returns a `voice` direction block (`piper_voice`, utterance-adapted `prosody` for Piper ONNX VITS, `acting_cue`, and pre-turn pause-shaped `spoken_text`), plus optional `voice_overrides` (`{ energy, sarcasm, chaos }`) clamped to naturalness-safe ranges.

### Security & Hardening
- Replaced the undeliverable `@users.noreply.github.com` disclosure email in `SECURITY.md` with GitHub Private Vulnerability Reporting, documented indirect prompt-injection boundaries, and added release provenance verification commands.
- Enforced `https://` whenever `OLLAMA_API_KEY` (or `GEMINI_API_KEY`) targets a non-loopback host (`SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` required for private cleartext tunnels).
- Hardened `SENSOR_HUMOR_PERSIST` (`0700` dir / `0600` file on POSIX + 1 MiB pre-parse size guard), bumped Node support floor and CI matrix to active LTS **Node 22 + Node 24** (`engines.node >= 22.0.0`), and tightened manifest floors (`@modelcontextprotocol/sdk ^1.32.1`, `ollama ^0.5.18`).

## [1.3.4] - 2026-12-08

- security(ci): add OpenSSF Scorecard workflow and Best Practices passing badge (#31, #34)
- security: SHA-pin CI/release/Pages GitHub Actions, pin Dockerfile base image digests, add SLSA build provenance + Cosign keyless signing, Dependabot config, and `fast-check` property fuzzing (#32)
- fix(ci): restore 40-char `cosign-installer` commit SHA (#33) and include `verify` in `release.yml` downstream `needs` arrays so `needs.verify.outputs.*` resolves on tag pushes

## [1.3.3] - 2026-12-06

- fix(mcp): add behavior-accurate 4-hint ToolAnnotations across all 11 tools (#29)
- docs: add M8ven Live Score badge to README (#28)
- security/ci: clear advisories (#23, #24, #25), add workflow_dispatch (#27), and pin Atlas 1.28.0 (#26)

## [1.3.2] - 2026-10-14

- Build fake credentials at runtime in `tests/dataset-pii-scrub.test.ts` so secret scanners do not flag test fixtures.

## [1.3.1] - 2026-09-07

Feature Pass after the 1.3.0 health swarm: mood×technique overlays, callback variation contract, scorecard model pin, tarball CI gate, language-conformance, and the confirming-audit close-outs. 425 → 700 tests.

### Added
- **Confirming Feature Pass (F-8c2e1a47 / F-7e2c9b14 / F-e4b17c2a / F-f0b39d16 / F-4a7e6c91)** —
  roast/heckle `technique: "callback"` now shares comic_timing's honor/vary/retirement path;
  overlay-coexistence copy is injected from `src/prompts/overlay.ts` (v1 fingerprints untouched);
  `mood_get` and `debug_status` list `allowed_techniques`; refused overlays no longer `tick()` the
  session; `release.yml` verify runs `npm run pack:check`.
- **mood×technique overlays on `roast` / `heckle`** — optional `technique` param (rule-of-three,
  misdirection, escalation, callback, understatement, auto). A capability matrix refuses combos
  that fight the frozen primary skeleton (`cynic`+`escalation` is the documented example). Overlay
  is flavor, not `mood.blend`.
- **Callback variation contract** — an honored `comic_timing` callback that would replay the
  planted setup verbatim is retried once, then left unhonored (no fire-count bump) if it is still
  a rerun.
- **Scorecard `--model` pin** — `npm run scorecard -- --model <id>` (or `SENSOR_HUMOR_SCORECARD_MODEL`)
  pins ONE model for a live scorecard run. Same-base A/B harness, not live per-mood routing.
- **`npm run pack:check`** — gzipped tarball budget (200 KiB), no `.wav` / `scripts/` / source maps /
  retired-mood leaks. Wired into CI after `npm test`. package.json `files` now ships `dist/**/*.js`
  and `dist/**/*.d.ts` only (maps stay local).
- **Language-conformance gate** — the comedy contract is English, but `qwen2.5:7b` occasionally
  code-switches out of the Latin script mid-generation (observed: a roast-mood `comic_timing` rewrite
  that continued in Chinese, which used to pass as a clean, `valid:true` line). `hasLanguageLeak`
  (a detection-only non-Latin-script gate — a contiguous foreign-word run **or** a high non-Latin
  letter ratio, computed over letters only) now runs as post-validation on all four comedy tools,
  mirroring the simile/harsh gates: one English-only retry, then an input-free English fallback if the
  code-switch persists, flagged `degraded_reason: 'language'`. It is a language-*conformance* degrade
  distinct from `safety-filter` (it never bumps the safety-filter fire counter), so downstream
  consumers — including the opt-in comedic-moods dataset capture — can branch on it and exclude
  code-switched rows. Accented Latin loanwords (`café`, `résumé`), punctuation, digits, and emoji do
  not trip it.

## [1.3.0] - 2026-07-07

A comprehensive dogfood swarm: a full health pass (Stage A bug/security + Stage B/C proactive /
humanization), a study-swarm-grounded feature pass, and a CRITICAL safety hardening. 294 → 425 tests.

### Added
- **`running_gag` tool** — the running-gag/callback mechanic is now usable. `running_gag(setup, tag)`
  plants a recurring bit the sidekick can call back to later; previously the callback path had **no
  runtime seeding** and never fired in production. It is safety-gated (a dirty gag is refused, never
  stored/replayed). Callback eligibility is research-grounded: a **distance gate**
  (`SENSOR_HUMOR_GAG_MIN_DISTANCE`, default 2) withholds a gag until enough turns pass, and a
  **retirement cap** (`SENSOR_HUMOR_GAG_MAX_FIRES`, default 3) retires it after a few fires (the
  inverted-U of humor repetition). Callbacks are instructed to escalate/vary, never repeat verbatim.
- **`debug_chain` tool** — a bounded per-call trace ring (last 10) for forensic debugging. One
  `debug_chain(limit?)` call reconstructs the generation pipeline for any recent output:
  `{ turn, tool, mood, input, prompt_fingerprint, retries, validators_triggered, degraded_reason,
  latency_ms }`. `SENSOR_HUMOR_FULL_TRACE=true` adds full prompt/raw/parsed text. In-memory only
  (never persisted). These two tools bring the total to **11**.
- **Observability over time** in `debug_status`: `fallback_rate` + `fallback_rate_recent` (a 20-call
  window), `consecutive_fallbacks` + `last_success_ts` (with one loud escalation line when the backend
  stays down), `running_gags` contents (not just a count), and LRU eviction counters.
- Machine-readable scorecard output (`SENSOR_HUMOR_SCORECARD_JSON=<path>`) for a nightly drift job;
  a `SENSOR_HUMOR_MAX_RETRIES` env knob (0–3).
- Caller legibility: `mood_set` returns `previous_mood` + `changed`; `comic_timing` returns
  `callback_honored` (a real callback vs a model-claimed one); the startup warning names
  `OLLAMA_API_KEY` on an auth failure.

### Fixed
- **Safety (CRITICAL)** — the terminal harsh-language gate had a single-homoglyph bypass: the
  confusable fold omitted the look-alikes for `i`/`s` (and, on adversarial re-audit, `b/f/l/n/r/u`),
  so a slur with one substituted Cyrillic/Greek/Armenian letter (e.g. a Cyrillic `і` for `i`) passed
  the gate and could reach the user — falsifying the SECURITY.md "defeats homoglyphs" claim. The
  detection fold now covers the common look-alikes for the **entire slur alphabet, both cases**
  (including the Cyrillic capital `Н`=H and Greek `Ν`=N classes), verified by an exhaustive both-case
  fuzz sweep. A runtime-derived coverage test fails CI if a new slur term ever adds an uncovered letter.
- `catchphrase_callback` no longer livelocks on a dirty persisted phrase (it was counted before the
  gate, permanently shadowing clean phrases).
- A non-object JSON response from a proxy/older Ollama is classified truthfully (`json-parse`) instead
  of a misleading `unknown`.
- Scorecard: the `dry` mood no longer false-FAILs on acronym runs (`API URL SDK`); the `chaotic` pivot
  is anchored + broadened; the `cynic` label no longer accepts roast labels; the Wilson interval is
  NaN-safe and reconciled with SPRT for the exit code.

### Changed
- CI now tests Node 22 (the release/Docker toolchain); release-notes extraction is awk-independent.
- README ships a concrete MCP client configuration example; `.env.example` clarifies the server reads
  `process.env` (it does not auto-load `.env`); SECURITY.md documents the supply-chain posture.

## [1.2.1] - 2026-06-30

### Fixed
- Dockerfile now copies `tsconfig.build.json` so the GHCR image builds. v1.2.0's `build` script
  became `tsc -p tsconfig.build.json` (to keep the dev-only scorecard out of the published dist),
  but the Docker build only copied `tsconfig.json`, so the v1.2.0 GHCR image failed. The npm
  package, GitHub Release, and Pages site for v1.2.0 were unaffected; this patch is npm-identical
  to 1.2.0 apart from the Docker build fix.

## [1.2.0] - 2026-06-30

Dogfood swarm: a research study-swarm grounded the design, then a full health pass
(bug/security + proactive + humanization) and a feature pass. 187 → 294 tests.

### Added
- **v1.2 Prompt Stability Lock** — a *form + safety* regression scorecard (explicitly NOT a
  "funniness" metric). A deterministic golden set + statistics run in `npm test`; `npm run
  scorecard` runs the live drift gate: per-mood conformance over N samples, gated on a **Wilson**
  score interval with a **three-valued PASS / FAIL / INCONCLUSIVE** verdict (FAIL only when the
  Wilson upper bound is below threshold) and **SPRT** early-stopping. The 6 v1 prompts are frozen
  (pinned by test — to change one, bump to a new version)
- **`SENSOR_HUMOR_PROMPT_VERSION=2` scaffolding** — v2 prompts load alongside v1, switchable
  per-session; `dry.v2` ships as the exemplar, other moods fall back to v1 per-mood
- `debug_status` now reports `safety_filter_fires` (how often the safety floor substituted a line),
  a `prompt_fingerprint` + `active_prompt_key` (drift attribution; exposes a silent prompt-version
  downgrade), and `unreachable_reason` (the classified cause when Ollama is down)

### Fixed
- **Safety (HIGH)** — `catchphrase_generate`/`catchphrase_callback` now run the terminal harsh/simile
  safety gate; previously model-generated (and persisted/replayed) catchphrases bypassed it entirely
- **Safety (HIGH)** — caller-input slur obfuscations are now de-obfuscated before the filter, so a
  zero-width, homoglyph, leetspeak (`r3tard`), intra-word-separator (`re-tard`), or combining-mark
  (`retárd`) slur in the caller's input can no longer be echoed back via a fallback
- `roast`/`heckle` now flag `degraded` on **any** safety substitution (an intermediate fallback as
  well as the terminal gate), and `comic_timing` includes a persistent prompt-leak in its terminal
  gate (substituted + flagged, not returned verbatim)
- Dirty (slur/simile) entries are dropped from a tampered/legacy persisted session on load
- Ollama request timeout now aborts the underlying HTTP request (no leaked socket on a hung backend);
  a 429/5xx retries with a short backoff instead of instantly re-hitting the limit
- Corrupt persisted gag no longer crashes `comic_timing`; session writes are atomic (temp + rename)

### Changed
- **`degraded_reason` is now a closed, documented enum** a consuming agent can branch on
  exhaustively (`safety-filter` | `connection` | `timeout` | `model-not-found` | `auth` |
  `rate-limit` | `server` | `http` | `json-parse` | `validation` | `exhausted` | `unknown`);
  `catchphrase_callback` carries the degraded signal like the other tools
- Threat-model docs reframed honestly: the regex filter is a deterministic **floor** (now defeats the
  common obfuscations) with a documented **ceiling** — it is not a learned moderation classifier and
  does not cover out-of-list variants, ASCII-art, full Unicode-confusables, or semantic/jailbreak harm
- Running gags + catchphrases are now bounded (LRU); persisted-snapshot schema is version-guarded;
  model/host/prompt-version env vars are validated
- 187 → 294 tests

## [1.1.1] - 2026-06-20

### Fixed
- npm README rendering: the logo and CI badge did not render on npmjs.com (npm does not proxy the absolute brand-repo image URL or the GitHub Actions `badge.svg`). The logo is now a repo-local `logo.png` referenced relatively, and the CI badge uses shields.io — both render on npm and GitHub.

## [1.1.0] - 2026-06-20

Comprehensive dogfood swarm: health pass (bug/security + proactive + humanization), a feature wave, and the full treatment.

### Added
- **Persistent session** — opt-in disk persistence (`SENSOR_HUMOR_PERSIST`) to `~/.sensor-humor/session.json` (override dir via `SENSOR_HUMOR_SESSION_DIR`). Callbacks survive a full server restart; the file auto-expires after 24h
- **Ollama Cloud auth** — `OLLAMA_API_KEY` sent as a `Bearer` header to a remote/cloud `OLLAMA_HOST`; never logged, persisted, or echoed
- **Degradation signal** — comedy tools return `degraded` + `degraded_reason` when output is a fallback (backend down) or a safety substitution, so a caller can tell a real joke from a canned one
- `debug_status` now reports live Ollama reachability, whether the model is pulled, resolved host/timeout/prompt-version, whether an API key is set, and generation stats (total/fallback calls, last reason, last latency)
- Startup health check verifies the configured model is **pulled**, not just that the daemon answers — prints the exact `ollama pull <model>` fix when it is missing
- `SENSOR_HUMOR_TEMPERATURE` env knob (clamped 0.0–2.0) for A/B sweeps
- CI `security` job: production-tree `npm audit` (critical gate) + TruffleHog OSS secret scan

### Fixed
- **Safety** — harsh/simile filters now run as a *terminal gate* after every retry, so a late retry (or a slur/simile in the caller's own input) can never reach the user
- `SENSOR_HUMOR_TIMEOUT_MS` guards NaN/non-numeric/≤0 values (a bad value no longer makes every call instant-timeout to a fallback)
- Removed the lossy trailing-brace stripper that corrupted output ending in `}`
- Ollama timeout timer is cleared on success (no dangling 30s timer holding the event loop open)
- `classifyError` now buckets HTTP / model-not-found / auth / rate-limit / server errors
- `sanitizeForPrompt` strips `\x7f` and the U+2028/U+2029 separators
- Graceful async shutdown (awaits transport close, double-signal guard, hard-exit safety net)

### Changed
- Tool errors return the structured shape (`code`/`message`/`hint`/`retryable`) with actionable hints instead of raw text
- `package.json` uses a `files` allowlist (+ repository/bugs/homepage); internal gate docs no longer ship in the npm tarball; CHANGELOG is restored to it
- Static fallback maps typed `Record<MoodStyle, string>` so a new mood fails the build until it has a fallback voice
- Docs: threat model now states file-system and secret access are conditional (persistence / cloud key); removed the unimplemented `SENSOR_HUMOR_OBSERVE` from the docs
- 160 → 187 tests

## [1.0.2] - 2026-03-31

### Added
- `session_reset` tool — reset all session state without restarting the server (9th tool)
- Ollama timeout with configurable `SENSOR_HUMOR_TIMEOUT_MS` (default 30s)
- Graceful shutdown on SIGINT/SIGTERM
- Startup Ollama health check (non-blocking)
- Error classification in Ollama retry loop (json-parse, connection, timeout, validation)
- Harsh filter safe fallback — slurs can never reach the user even after retry failure
- Mood-specific fallback text (cynic: "Of course:", cheeky: "Oh honey", etc.)
- Input sanitization via `sanitizeForPrompt()` on all tool inputs and session summaries
- HARSH_FILTER base64-encoded for clean source diffs
- Prompt map validation at startup
- Session `bufferStats()` method for debug introspection
- 160 tests (up from 92)

### Fixed
- Regex injection vulnerability in catchphrase word-boundary matching
- Deterministic catchphrase selection (fixed `>=` to `>` tiebreaker)
- Catchphrase dedup guard prevents duplicate generation
- Dead variable removal across tool files
- JSON artifact brace trimming in Ollama response cleanup

### Changed
- `findCallbackCandidates` uses word-boundary regex with escaping (was substring match)
- Mood state captured at function entry to prevent mid-execution drift
- `ROAST_LABEL_PATTERN` consolidated to single export (was duplicated)

## [1.0.1] - 2026-03-25

### Added
- CHANGELOG.md
- Version alignment test suite (3 tests)

### Changed
- SHA-pin CI workflow actions (checkout, setup-node, upload-pages-artifact, deploy-pages) for supply chain security

## [1.0.0] - 2026-02-27

### Changed
- Promoted to v1.0.0 — production-stable release
- Shipcheck audit pass: SECURITY.md, threat model, structured errors, operator docs

## [0.1.0] - 2026-02-22

### Added
- Initial release
- MCP comedy sidekick with Ollama-powered comedic personality
- 6 moods, stateful session gags
- Piper voice integration via mcp-voice-soundboard
- 7 tools for humor generation
