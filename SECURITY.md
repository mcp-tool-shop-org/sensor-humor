# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 1.x     | Yes       |
| < 1.0   | No        |

## Reporting a Vulnerability

Please report security vulnerabilities privately via [GitHub Security Advisories](https://github.com/mcp-tool-shop-org/sensor-humor/security/advisories/new) or by email at **64996768+mcp-tool-shop@users.noreply.github.com**. Do not file public issues for security vulnerabilities.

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

## Scope

This tool runs over MCP stdio transport and is local-first.

- **Data touched:** User-provided text for comedic rewriting (in-memory; persisted to disk only when `SENSOR_HUMOR_PERSIST=true`).
- **Network egress:** Connects to Ollama at `OLLAMA_HOST` (default `http://127.0.0.1:11434`). Remote hosts are explicit operator configuration.
- **Secrets:** None required locally. If `OLLAMA_API_KEY` is set, it is read from the environment and sent only as a `Bearer` header to `OLLAMA_HOST` — never logged, persisted, or echoed.
- **Telemetry:** None collected or sent.
- **Supply chain:** CI runs `npm audit --audit-level=high`, TruffleHog secret scanning, and `fast-check` fuzzing on every PR. All GitHub Actions and Docker base images are pinned by full SHA digest. Dependabot security alerts are enabled (`.github/dependabot.yml` with `open-pull-requests-limit: 0` for manual review).
- **File system:** None by default. With `SENSOR_HUMOR_PERSIST=true`, writes one file (`~/.sensor-humor/session.json`, overridable via `SENSOR_HUMOR_SESSION_DIR`) with 24h expiry.
- **Output safety:** Deterministic regex + normalization floor (`NFKC`, zero-width/bidi strip, homoglyph/leetspeak/separator folding on detection) gates output and persisted snapshot reload. Best-effort deterministic floor, not a learned classifier.
- **Tool errors:** Return structured `{code, message, hint, retryable}` payloads; invalid schemas fail before handlers via MCP SDK `InvalidParams`.
