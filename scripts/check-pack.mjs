#!/usr/bin/env node
/**
 * Tarball budget (Feature Pass FP-5 / ROADMAP v1.1 leftover).
 *
 * `npm pack --dry-run --json` and fail if:
 *   - gzipped package size exceeds CAP_BYTES
 *   - a .wav or .map leaked
 *   - scripts/, dist/dataset/, or dist/scorecard/ leaked
 *   - a retired mood name (absurdist/sardonic/wholesome/unhinged) is in the tarball
 *
 * Zero deps. CI and `npm run pack:check` both call this.
 */
import { execSync } from 'node:child_process';

/**
 * Gzipped cap — the original v1.1 ROADMAP gate. Language READMEs are force-included by npm;
 * source maps and offline dataset/scorecard modules are excluded so the tarball stays well
 * below the 200 KiB line.
 */
const CAP_BYTES = 200 * 1024;
const RETIRED_MOODS = ['absurdist', 'sardonic', 'wholesome', 'unhinged'];

function parsePackJson(stdout) {
  const text = String(stdout).trim();
  // npm may print a JSON array or a single object; notices go to stderr.
  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed[0] : parsed;
}

// Literal command string via execSync avoids Node 24+ DEP0190 (execFileSync args + shell:true)
// while remaining cross-platform on Windows (npm.cmd) and POSIX.
const stdout = execSync('npm pack --dry-run --json', {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
const info = parsePackJson(stdout);
const size = Number(info.size);
const files = Array.isArray(info.files) ? info.files.map((f) => String(f.path ?? f)) : [];

const failures = [];
if (!Number.isFinite(size)) {
  failures.push('npm pack --json did not report a numeric `size`');
} else if (size > CAP_BYTES) {
  failures.push(
    `tarball ${size} bytes exceeds ${CAP_BYTES} (${(size / 1024).toFixed(1)} KiB > ${CAP_BYTES / 1024} KiB)`,
  );
}
for (const p of files) {
  const lower = p.replace(/\\/g, '/').toLowerCase();
  if (lower.endsWith('.wav')) failures.push(`wav leaked: ${p}`);
  if (lower.endsWith('.map')) failures.push(`source map leaked: ${p}`);
  if (/(^|\/)scripts\//.test(lower)) failures.push(`scripts/ leaked: ${p}`);
  if (/(^|\/)dist\/dataset\//.test(lower)) failures.push(`dist/dataset/ leaked: ${p}`);
  if (/(^|\/)dist\/scorecard\//.test(lower)) failures.push(`dist/scorecard/ leaked: ${p}`);
  for (const mood of RETIRED_MOODS) {
    if (lower.includes(mood)) failures.push(`retired mood "${mood}" in tarball: ${p}`);
  }
}

if (failures.length) {
  console.error('[pack:check] FAIL');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(
  `[pack:check] PASS — ${size} bytes (${(size / 1024).toFixed(1)} KiB) ≤ ${CAP_BYTES / 1024} KiB, ${files.length} files, no wav/maps/scripts/dataset/scorecard/retired-moods`,
);
