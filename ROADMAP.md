# sensor-humor Roadmap

**Current:** v1.4.0 — shipping 2026-12-11
**Quality baseline:** 6 moods wired to 5-layer Character Voice Profiles, 3 providers (`ollama` local `qwen2.5:7b`, `neon` Google API `gemini-4-neon`, `colab` Google Colab Compute Units `qwen2.5:14b`), 12 tools (`sidekick_react` autonomous improv), utterance-adaptive Piper voice prosody + sliders, 730+ tests, terminal safety + HTTPS credential gates.

Everything below must meaningfully move quality, determinism, debuggability, developer time, or end-user edge. Nothing else gets in.

---

## v1.1 — Tarball Hygiene + CI Gate (1 day)

The v1.0.0 publish shipped 1.6MB because voice-demos/, scripts/, debug.log, and stale dist files leaked into the tarball. Fix before any more publishes.

- [x] Add `.npmignore` (exclude voice-demos/, scripts/, debug.log, site/, tests/, .github/, *.prompt.ts source) (2026-03-31)
- [x] Add `npm pack --dry-run` verification to CI — `npm run pack:check` (fail if gzipped tarball > 200 KiB; source maps excluded from `files`) (2026-09-06)
- [x] Clean stale dist/ files from deleted moods (absurdist, sardonic, wholesome, unhinged) — live moods only; pack:check fails on a retired-mood filename (2026-09-06)
- [x] Patch bump to v1.0.1, publish clean tarball (shipped 2026-03-25)

**Gate:** `npm pack --dry-run` shows < 200KB, no .wav files, no scripts.

---

## v1.2 — Prompt Stability Lock — ✅ SHIPPED 2026-06-30 (dogfood swarm feature pass)

The prompt war taught us that small wording changes cause 20%+ swings. Lock what works — and measure it with statistics that don't cry wolf.

**Honest scope (what the gate measures):** *structural form + safety*, NOT "funniness." It checks that output matches the mood skeleton, avoids similes, passes the safety filters, and is non-degraded — a **form-and-safety regression gate**, not a comedy-quality metric. Automated humor scoring is unreliable: the best LLM-vs-human funniness correlation is only ρ≈0.2, and pattern conformance ≠ originality. (Grounded in a research study-swarm run during the 2026-06-30 dogfood swarm.)

- [x] Snapshot all 6 mood prompts as v1 frozen — `tests/scorecard-frozen-prompts.test.ts` pins each v1 fingerprint; an in-place edit fails CI and names the fix (bump to v2)
- [x] Add a prompt fingerprint to `debug_status` (hash of active prompt text + model id) for drift attribution — `prompt_fingerprint` + `active_prompt_key`
- [x] `SENSOR_HUMOR_PROMPT_VERSION=2` scaffolding — v2 prompts load alongside v1, switchable per-session
- [x] **Per-PR gate (fast, deterministic):** (`src/scorecard/rules.ts` GOLDEN_SET + stats tests in `npm test`) a small golden set (10–20 fixed inputs) asserting skeleton rules + safety-filter behavior. Exact-match ONLY on the CPU-side regex/base64 layer — never on stochastic humor text (temp=0 is not deterministic on GPU).
- [x] **Drift gate (statistical, manual/nightly via `npm run scorecard`):** mood hit-rate over N≈150–200 calls/mood, gated on a **Wilson** score interval with a **three-valued PASS / FAIL / INCONCLUSIVE** verdict (FAIL only when the Wilson *upper* bound < 0.65; INCONCLUSIVE collects more rather than blocking a merge). Use **SPRT** early-stopping to cut the average sample count ~78%.

**Why not the old "N=10, fail below 65%":** at N=10 a healthy 75% mood dips below 65% ~22% of the time by chance (~73% false-alarm across 6 moods) — a flaky gate the team learns to mute, so a real regression later ships unnoticed. The fix is to split a fast deterministic per-PR gate from a sound statistical nightly drift gate.

**Gate:** per-PR golden set in `npm test`; nightly statistical drift job with a Wilson/SPRT three-valued verdict.

---

## v2.0 — The Session Upgrade (4-6 weeks, ~15h/week)

### Priority 1: Persistent Session (2 days)

In-memory session dies on server stop. For long coding marathons, callbacks to turn-47 on turn-120 after restart is the killer feature.

**SHIPPED in v1.1.0 (2026-06-20).**

- [x] Add `serialize()` / `fromSnapshot()` to session.ts (JSON-safe: convert Map to entries)
- [x] File-based persistence: `~/.sensor-humor/session.json` (write on every state mutation, read on startup; dir overridable via `SENSOR_HUMOR_SESSION_DIR`)
- [x] `SENSOR_HUMOR_PERSIST=true` env toggle — off by default, falls back to in-memory
- [x] Session expiry: auto-clear if file > 24h old (stale gags aren't funny)
- [x] Tests: serialize → fromSnapshot roundtrip, catchphrase Map survives, ring buffer capped

**Gate:** Callback references turn-47 bits on turn-120 after full server restart. ✅

### Priority 2: Chain Trace Tool (1 day) — ✅ SHIPPED in v1.3.0

When a roast lands weird, you should debug why in seconds — not grep through console logs.

- [x] Add trace ring buffer to session (last 10 calls)
- [x] Each trace entry: `{ turn, tool, mood, input, prompt_hash, ollama_raw, parsed_output, retries, validators_triggered, latency_ms }`
- [x] `debug_chain(limit?)` tool returns last N traces as JSON
- [x] Optional: `SENSOR_HUMOR_FULL_TRACE=true` adds full prompt text + Piper params to trace

**Gate:** One tool call reconstructs the full generation pipeline for any recent output. ✅

### Priority 3: Per-Mood Model Selection — **WON'T** (study-swarm 2026-09)

Always-on `SENSOR_HUMOR_MODEL_MAP` (mood→7B weights) is a persona discontinuity plus a VRAM/cold-load hitch. Published routers are capability/cost between *unequal* models, not peer-7B style maps. Keep one `qwen2.5:7b`.

- [x] Scorecard/harness model A/B on the **same** base: `npm run scorecard -- --model <id>` (or `SENSOR_HUMOR_SCORECARD_MODEL`). Not live per-call routing. (2026-09-06)
- [ ] ~~`SENSOR_HUMOR_MODEL_MAP` live mood→weights~~ **WON'T**
- [ ] Hard-case cascade (cheap generator, escalate on scorer) — only if a measured 7B ceiling is proven

**Gate:** A scorecard run can pin a single model without changing the server's default.

### Priority 4: Voice Personality Sliders — ✅ SHIPPED in v1.4.0 (2026-12-11)

Fixed prosody per mood is good. Utterance-adaptive prosody + user-tunable sliders per call is better.

- [x] Add optional `voice_overrides` param (`{ energy?: number, sarcasm?: number, chaos?: number }`) across comedy tools & `mood_set`
- [x] Map semantic sliders + utterance delivery beats (`deadpan`, `slow-burn`, `the-tell`, `withheld`, `snap`, `conspiratorial`, `escalating`) to Piper ONNX VITS knobs + pre-turn `spoken_text` pause beats + `acting_cue`
- [x] Clamp all values to naturalness-safe ranges (`length_scale ∈ [0.70, 1.55]`, `noise_scale ∈ [0.15, 0.95]`, `noise_w_scale ∈ [0.15, 0.98]`, `volume ∈ [0.50, 1.35]`), verified by `fast-check` fuzzing
- [x] Return effective `voice` block directly on tool results + `debug_status`

**Gate:** `voice_speak(mood: "roast", voice_overrides: { sarcasm: 1.5 })` produces audibly different output vs default.

### Priority 5: Mood-Specific Technique Combos — ✅ SHIPPED (2026-09-06)

Let users dial precision: "give me a cheeky heckle with misdirection." Bounded overlay inside one frozen primary skeleton — not `mood.blend`.

- [x] Extend roast/heckle params with optional `technique` override
- [x] Build mood×technique capability matrix (not all combos valid)
- [x] Reject invalid combos with clear error: "cynic doesn't support escalation — try understatement or callback"
- [x] Tests for valid/invalid combos

**Gate:** `roast(target, context, technique: "misdirection")` produces misdirection-shaped roast in current mood voice. Invalid combos throw `InvalidTechniqueError` (MCP `validation`) before the model is called.

---

## v2.1 — Comedy Intelligence — **WON'T as specified** (study-swarm 2026-09)

The 2026-09 Feature Pass study-swarm grounded these as known-broken defaults. The grounded slice that *did* ship is mood×technique overlays + the callback variation contract (v2.0 P5 + FP-2).

### Adaptive Difficulty — **WON'T** on 👍/👎 or catchphrase-reuse

Stickiness and reuse are dark-pattern-confounded / circular. The scorecard stays a form-and-safety gate.

### Callback Graph — **WON'T**

Keep the tagged ring + distance gate + retirement cap + no-verbatim. Inferred multi-hop edges help long factual QA and lose surface form; humor *is* the surface form.

### Ensemble Mood Blending — **WON'T**

Moods stay exclusive. Two style cards fail to co-activate; a coding session is already the hostile case for persona death. Technique overlays inside one frozen skeleton are the Pareto frontier (shipped).

### Unsolicited sidekick speech — **WON'T**

Stay strictly reactive (MCP wait-to-be-called). Unsolicited help raises self-threat; interruption resumption is minutes.

---

## Non-Priorities (explicit pushback)

These are not planned for any version unless proven necessary by real usage data.

| Idea | Why not |
|------|---------|
| Larger models (14b, 70b) | Only if we hit a hard ceiling on new moods. 7B with skeleton prompts is the moat. |
| RAG memory / callback graph | Tagged ring + distance/retirement is the product. Graphs lose surface form. |
| Multilingual comedy | English-only. Comedy doesn't translate; prompts would need full rewrites per language. |
| UI dashboard | CLI/MCP debug tools first. If debug_chain isn't enough, then consider. |
| Cloud TTS (Azure, ElevenLabs) | Piper local is the moat. No latency, no API keys, no cost. |
| Plugin marketplace | One tool, one voice. Don't fragment before proving the core loop. |
| Streaming responses | Comedy needs the full bit before delivery. Streaming kills timing. |

---

## Lessons from v1.0 (carry forward)

1. **Skeleton prompts > ban lists.** Fill-in-the-blank patterns forced 7B models to 70%+ where soft constraints plateaued at 20-40%.
2. **Post-validation is non-negotiable.** Prompt bans alone don't prevent simile/metaphor leaks. Regex + retry + fallback is the deterministic gate.
3. **Scorecard before ship.** 10 calls, pattern-matched, hit rate calculated. No vibes-based quality assessment.
4. **Model A/B before prompt A/B.** When prompts plateau, the model is the variable — not more prompt words.
5. **Replace, don't compromise.** Unhinged at 0% became zoomer at 80%. Wholesome at 20% became cheeky at 90%. Never ship a mood that fails its own definition.
6. **Voice makes comedy stick.** Piper prosody turned "good text" into "addictive experience." The 4 knobs per mood are worth the integration cost.

---

*Last updated: 2026-09-06 — Feature Pass study-swarm lock (FP-1..FP-5)*
