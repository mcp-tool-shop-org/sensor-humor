# Scorecard

**Repo:** `@mcptoolshop/sensor-humor`
**Date:** 2026-12-11
**Type tags:** `[npm]` `[mcp]` `[container]`

## Pre-Remediation Assessment (v1.0.0 → v1.3.4 Audits)

| Category | Score | Notes |
|----------|-------|-------|
| A. Security | 8/10 | Strong local-first defaults, 6-stage homoglyph/leet safety gate, SLSA + Cosign + OIDC; needed deliverable GitHub Advisory CVD channel and remote `OLLAMA_API_KEY` HTTPS enforcement |
| B. Error Handling | 10/10 | Structured `{code, message, hint, retryable}` tool errors, closed `DegradedReason` union, circuit breaker, NaN/fuzz guards |
| C. Operator Docs | 9/10 | Starlight handbook, 8-language READMEs, 4-hint MCP `ToolAnnotations`; minor model-tag and Node floor alignment needed |
| D. Shipping Hygiene | 9/10 | SHA-pinned Actions, digest-pinned Dockerfile, `pack:check`, `atlas check`, `fast-check` fuzzing; Node 20 EOL floor needed bump to Node 22/24 |
| E. Identity (soft) | 10/10 | Brand logo, Starlight site, OpenSSF Scorecard + Best Practices Passing badges |
| **Overall** | **46/50** | |

## Key Gaps Remediated (2026-12-11)

1. Replaced undeliverable `@users.noreply.github.com` email in `SECURITY.md` with GitHub Private Vulnerability Reporting and documented indirect prompt-injection boundaries + release signature verification.
2. Enforced `https://` when `OLLAMA_API_KEY` targets a non-loopback `OLLAMA_HOST` (with explicit `SENSOR_HUMOR_ALLOW_INSECURE_HTTP=true` tunnel override).
3. Upgraded runtime floor and CI matrix from EOL Node 20 to active LTS Node 22 + Node 24 (`engines.node >= 22.0.0`), tightened `@modelcontextprotocol/sdk` manifest floor to `^1.32.1`, and hardened persisted `session.json` (`0700`/`0600` POSIX permissions + 1 MiB pre-parse cap).

## Post-Remediation

| Category | Before | After |
|----------|--------|-------|
| A. Security | 8/10 | 10/10 |
| B. Error Handling | 10/10 | 10/10 |
| C. Operator Docs | 9/10 | 10/10 |
| D. Shipping Hygiene | 9/10 | 10/10 |
| E. Identity (soft) | 10/10 | 10/10 |
| **Overall** | 46/50 | **50/50** |
