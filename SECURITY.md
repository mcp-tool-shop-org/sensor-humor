# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 1.x     | Yes       |
| < 1.0   | No        |

## Reporting a Vulnerability

Please report security vulnerabilities privately via [GitHub Security Advisories (Private Vulnerability Reporting)](https://github.com/mcp-tool-shop-org/sensor-humor/security/advisories/new). Do not file public issues for security vulnerabilities.

Include:
- Description of the vulnerability
- Steps to reproduce
- Version affected
- Potential impact

### Response Timeline

| Action | Target |
|--------|--------|
| Triage / acknowledge report | 48 hours |
| Assess severity | 7 days |
| Release fix | 30 days |
| Coordinated public disclosure | 90 days |

## Scope & Threat Model

This tool runs over MCP stdio transport and is local-first by default.

- **Data touched:** User-provided text for comedic rewriting (in-memory by default; persisted to disk only when `SENSOR_HUMOR_PERSIST=true`, and written to an append-only dataset file only when `SENSOR_HUMOR_CAPTURE=<path>` is explicitly set).
- **Network egress & TLS enforcement:**
  - **Local Ollama (default):** Connects to `OLLAMA_HOST` (default `http://127.0.0.1:11434`). Keep local Ollama bound to `127.0.0.1` and pull models only from trusted registries.
  - **Remote Ollama (`OLLAMA_API_KEY`):** If `OLLAMA_API_KEY` is configured for a non-loopback `OLLAMA_HOST`, `sensor-humor` **refuses unencrypted `http://`** and fails closed to prevent cleartext credential and prompt exposure unless `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` is explicitly set for a trusted private tunnel.
  - **Google Gemini API (`gemini-4-neon`, opt-in):** When `SENSOR_HUMOR_PROVIDER=neon` (or `GEMINI_API_KEY` / `GOOGLE_API_KEY` is configured with the Neon provider), requests go exclusively over `https://` to Google's `generativelanguage.googleapis.com` Interactions API with `store: false` by default (opting out of server-side log storage).
  - **Google Colab Compute Units (opt-in):** When `SENSOR_HUMOR_PROVIDER=colab`, code execution runs on the operator's authenticated Google Colab runtime via the official `colab` CLI (`google-colab-cli`), keeping inference inside the operator's assigned Colab VM.
- **Secrets:** None required locally. API keys (`OLLAMA_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`) are read strictly from environment variables, sent only over authenticated headers, and never logged, persisted to disk, or echoed (`debug_status` reports only boolean presence).
- **Telemetry:** None collected or sent.
- **Supply chain:** CI runs `npm audit --audit-level=high` (root and `site/`), TruffleHog secret scanning, `atlas check`, and `fast-check` fuzzing on every PR. All GitHub Actions and Docker base images are pinned by full SHA digest. Dependabot security alerts are enabled (`.github/dependabot.yml` with `open-pull-requests-limit: 0` for manual review).
- **File system:** None by default. With `SENSOR_HUMOR_PERSIST=true`, writes one owner-restricted file (`~/.sensor-humor/session.json`, `0700` dir / `0600` file on POSIX, overridable via `SENSOR_HUMOR_SESSION_DIR`) atomically via temp-and-rename, with a 24h expiry and a 1 MiB pre-parse size guard.
- **Output safety & indirect prompt-injection boundary:** Deterministic regex + normalization floor (`NFKC`, zero-width/bidi strip, homoglyph/leetspeak/separator/mark folding on detection) plus a Latin-script language-conformance gate run on every tool output and persisted snapshot reload. This is a best-effort deterministic floor for developer workstation use, **not** a learned semantic classifier or indirect prompt-injection firewall. Because MCP tool outputs enter the host LLM's context window, do **not** feed untrusted third-party text (public chat, scraped web content, untrusted issue bodies) or untrusted remote model endpoints into `sensor-humor` on a privileged host agent without downstream moderation.
- **Tool errors:** Return structured `{code, message, hint, retryable}` payloads; invalid schemas fail before handlers via MCP SDK `InvalidParams`.

## Verifying Release Provenance

Every tagged release publishes npm OIDC provenance, GitHub SLSA build attestations, and keyless Sigstore Cosign bundles (`.sigstore.json`):

```bash
# 1. Verify npm registry provenance & signatures
npm audit signatures

# 2. Verify GitHub SLSA build provenance on a downloaded release tarball
gh attestation verify mcptoolshop-sensor-humor-<version>.tgz --repo mcp-tool-shop-org/sensor-humor

# 3. Verify keyless Cosign signature bundle
cosign verify-blob \
  --bundle mcptoolshop-sensor-humor-<version>.tgz.sigstore.json \
  --certificate-identity-regexp "https://github.com/mcp-tool-shop-org/sensor-humor/.github/workflows/release.yml@refs/tags/v.*" \
  --certificate-oidc-issuer "https://token.actions.githubusercontent.com" \
  mcptoolshop-sensor-humor-<version>.tgz
```
