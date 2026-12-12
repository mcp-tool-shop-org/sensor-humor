---
title: Voice Integration & Prosody v2
description: Cross-engine ComedicVoiceDirective v2, zero-collision Piper & Kokoro voice casting, -18 LUFS mastering, and sub-second localhost sidecar streaming
sidebar:
  order: 4
---

`sensor-humor` pairs natively with [`@mcptoolshop/voice-soundboard-mcp`](https://github.com/mcp-tool-shop-org/mcp-voice-soundboard) (`v1.2.0+`) and [`@mcptoolshop/voice-soundboard-core`](https://www.npmjs.com/package/@mcptoolshop/voice-soundboard-core) (`v1.2.0+`) to deliver spoken comedy with utterance-adaptive prosody, technique-specific SSML-lite micro-timing, `-18.0 LUFS` broadcast loudness normalization, and sub-second Time-To-First-Audio (TTFA).

## Two-tier voice contract (`voice` + `voice_directive`)

Every comedy output returns two synchronized voice blocks:

1. **`voice` (`VoiceDirection`, backward-compatible):** Utterance-adapted Piper ONNX VITS scales (`length_scale`, `noise_scale`, `noise_w_scale`, `volume`), reciprocal `kokoro_voice` / `kokoro_speed`, `delivery_beat`, `acting_cue`, and pause-shaped `spoken_text`.
2. **`voice_directive` (`ComedicVoiceDirective` v2, `schemaVersion: "comedic-voice-directive/v2"`):** Pre-validated cross-engine directive carrying `plainText`, `ssmlLiteText` (`<speak>` with technique-aware `<break>` and `<prosody rate>` cues, sanitized via `escapeVoiceMarkup`), optional covert `subtext`, reciprocal setup → punchline rate envelopes, language-adapted F0 targets (negative mean F0 for English irony; `0 st` + pause/contour emphasis for tonal Mandarin `zf_*`/`zm_*`), and lossless `engineHints` for both Piper VITS and Kokoro v1.0/v1.1.

## Zero-collision 6-character voice & acoustic matrix

Every character has a dedicated Piper ONNX voice **and** a dedicated top-graded Kokoro v1.0/v1.1 voice (`6/6` distinct speakers on both engines, matching US/UK accent and vocal register across engines), ordered monotonically from slowest deadpan drag (`cynic`) to fastest manic escalation (`chaotic`):

| Mood | Piper ONNX Voice | Kokoro v1.0/v1.1 Voice | VITS `length_scale` | Kokoro `speed` (`setup → punch`) | VITS `noise` / `noise_w` | Measured Kokoro Duration* | Integrated Loudness (` peak `) |
|------|------------------|------------------------|---------------------|----------------------------------|--------------------------|---------------------------|--------------------------------|
| `cynic` | `en_US-norman-medium` | `am_michael` | `1.16` (`1.24` live) | `0.862x` (`0.90x → 0.84x`) | `0.48` / `0.55` | `6,390 ms` | `-18.95 LUFS` (`-1.00 dBFS` ceiling) |
| `dry` | `en_GB-alan-medium` | `bm_george` | `1.10` (`1.18` live) | `0.909x` (`0.94x → 0.88x`) | `0.45` / `0.50` | `6,796 ms` | `-17.88 LUFS` (`-1.95 dBFS`) |
| `roast` | `en_US-ryan-high` | `am_fenrir` | `0.98` (`0.96` live) | `1.020x` (`1.02x → 0.92x`) | `0.70` / `0.82` | `4,009 ms` | `-18.56 LUFS` (`-1.00 dBFS` ceiling) |
| `cheeky` | `en_GB-cori-high` | `bf_emma` (Grade B-) | `0.95` (`0.95` live) | `1.053x` (`1.05x → 0.96x`) | `0.72` / `0.84` | `3,974 ms` | `-18.09 LUFS` (`-2.33 dBFS`) |
| `zoomer` | `en_US-kristin-medium` | `af_heart` (Grade A) | `0.84` (`0.82` live) | `1.190x` (`1.22x → 1.08x`) | `0.75` / `0.88` | `3,475 ms` | `-18.81 LUFS` (`-1.00 dBFS` ceiling) |
| `chaotic` | `en_US-lessac-high` | `af_bella` (Grade A-) | `0.82` (`0.80` live) | `1.220x` (`1.18x → 1.28x`) | `0.78` / `0.90` | `2,723 ms` | `-17.89 LUFS` (`-3.06 dBFS`) |

*\*Measured on 24 kHz CPU Kokoro v1.0 ONNX (`kokoro-onnx 0.6.1`) across the canonical two-clause line `"The deployment passed every check, naturally production is down."` Every stem hits the ITU-R BS.1770-4 / EBU R128 `-18.0 LUFS` target or rides the `-1.00 dBFS` anti-clipping peak ceiling without digital distortion.*

### Empirical VITS clarity clamps & semantic sliders

Pass `voice_overrides: { energy, sarcasm, chaos }` (`[0.25, 2.0]`, baseline `1.0`) on `mood_set` or per call:

- **Consonant-clarity bounds:** Piper VITS scales are clamped to `noise_scale ∈ [0.35, 0.78]` and `noise_w_scale ∈ [0.40, 0.90]` so liquid consonants never smear at extreme slider values.
- **Sarcasm compression:** On deadpan/suppressed profiles (`dry`, `cynic`), raising `sarcasm > 1.0` increases `length_scale` (slower drag) while **compressing** `noise_scale` and `noise_w_scale` (flatter F0 & steadier rhythm).

## Technique-aware SSML-lite micro-timing

Untrusted caller and raw LLM substrings are escaped via `escapeVoiceMarkup()` before wrapping in `<speak>...</speak>` (neutralizing `<break>`, `{emotion}`, and `[sfx]` injection) and pre-validated against `SHIP_LIMITS` (`10,000 ms` max cumulative break budget):

- **`rule-of-three`:** `220 ms` beat after Item 1, `520 ms` suspension pause before Item 3, and `<prosody rate="90%"><emphasis level="strong">` on Item 3.
- **`misdirection`:** `450 ms` rhetorical pivot break + post-pivot rate drop.
- **`understatement`:** `>= 550 ms` dry pause with `sfx: false` enforced so procedural SFX never undercut deadpan restraint.
- **`escalation`:** Progressive clause acceleration (`100% → 106% → 112%`) with crisp `180 ms` snap breaks.
- **`callback`:** `320 ms` recognition pause + `<emphasis level="moderate">` payoff.

## Direct localhost sidecar streaming & TTFA benchmark

Instead of waiting ~`850 ms` for a host LLM to read `sensor-humor`'s JSON response and issue a second `voice_speak` tool call (`Pattern A`), start `voice-soundboard-mcp` as a localhost HTTP sidecar:

```bash
PORT=11435 npx -y @mcptoolshop/voice-soundboard-mcp --ambient
```

Then configure `sensor-humor` to stream directives directly over loopback MCP Streamable HTTP:

```bash
SENSOR_HUMOR_SOUNDBOARD_URL=http://127.0.0.1:11435/mcp
SENSOR_HUMOR_SOUNDBOARD_TWO_CHUNK=true   # default: split setup -> punchline for sub-second TTFA
SENSOR_HUMOR_SOUNDBOARD_AMBIENT=true     # route sidekick_react.subtext -> voice_inner_monologue
```

### Measured Time-To-First-Audio (CPU Kokoro v1.0 ONNX, `$0` GPU spend)

Measured across 3 warm trials on a 111-character two-clause `the-tell` line (`"Compiled cleanly on the first attempt with zero warnings; obviously production staging is already burning down."`):

| Delivery Architecture | Median TTFA | Trials (`ms`) | Total Wall (`ms`) | TTFA Reduction vs Pattern A |
|-----------------------|-------------|---------------|-------------------|-----------------------------|
| **Pattern A:** Host-LLM 2-turn MCP relay (`+850 ms` LLM tool-dispatch hop) | `1,879 ms` | — | `1,879 ms` | Baseline |
| **Pattern B:** Direct localhost sidecar (`1-chunk` full utterance) | `1,029 ms` | `1029, 1230, 999` | `1,029 ms` | **`-45.2%`** |
| **Pattern C:** Direct localhost sidecar (`2-chunk` setup → punchline streaming) | **`513 ms`** | **`518, 500, 513`** | `1,009 ms` | **`-72.7%` (`-50.1%` vs 1-chunk)** |

Because chunk 1 (the setup clause, ~`2.1 s` of spoken audio) arrives in **`513 ms`**, playback begins well inside the `< 900 ms` conversational floor while chunk 2 (the pre-punchline `<break>` + slower punchline clause) finishes synthesizing ~`496 ms` later—over `1.5 s` before chunk 1 finishes playing. If the sidecar is offline, `sensor-humor` degrades gracefully (`audio.degraded_audio: true`) without failing the comedy turn.
