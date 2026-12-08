# Contributing to sensor-humor

Thank you for contributing to `@mcptoolshop/sensor-humor`!

## Development Setup

1. Clone the repository and install dependencies from the committed lockfile (Node >= 20 required):

   ```bash
   npm ci
   ```

2. Run the full verification suite (TypeScript typecheck, ESLint zero-warning check, build, unit tests, and `fast-check` property-based fuzz tests):

   ```bash
   npm run typecheck
   npm run lint
   npm run build
   npm test
   ```

3. Verify packaging, dependencies, and architecture boundaries:

   ```bash
   npm run pack:check
   npm audit --audit-level=high
   npx --yes @dogfood-lab/atlas@1.28.0 check
   ```

## Pull Request Guidelines

- Keep changes focused and ensure `npm run typecheck`, `npm run lint`, `npm run build`, `npm test`, and `npm run pack:check` all pass with zero warnings.
- Add or update unit and `fast-check` property-based fuzz tests in `tests/` for any new or modified behavior.
- Never commit secrets, tokens, credentials, local machine paths, or personal information.
- Do not open security vulnerability reports as public issues; see [SECURITY.md](SECURITY.md) for private reporting via GitHub Security Advisories.
