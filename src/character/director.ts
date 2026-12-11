/**
 * Character Acting Director, Scale-Aware Autonomy & Longitudinal Rapport Builder.
 *
 * Turns the 5-layer Character Voice Model (src/character/profiles/*.json) into live runtime
 * acting direction, solving the "LLM joke-vending" failure mode:
 *
 * Research grounding:
 * 1. Ajayi & Mitra 2026 (HumorGen, arXiv:2604.09629) & Cheng et al. 2023 (CoMPosT, arXiv:2310.11501):
 *    Worldview/psychodynamic personas outperform surface pun/joke generators (55-63% vs 34.9% win rate),
 *    and multi-dimensional individuated traits prevent coarse persona caricature.
 * 2. Huang et al. 2026 ("Not Human, Funnier", arXiv:2602.12763) & Palacios Patino et al. 2026
 *    (arXiv:2611.00492): Real comedic sets rely on irony, timed pauses, exaggeration, and candid
 *    observations — almost never setup-punchline "jokes" (2/50). LLMs fail by overwriting like a
 *    scriptwriter (51w vs 9.4w human improv turns) and defaulting to polite positivity.
 * 3. Yun et al. 2025 (EMNLP Findings, DOI:10.18653/v1/2025.findings-emnlp.836), Haase et al. 2026
 *    (arXiv:2601.21339), & Tam et al. 2024 (arXiv:2408.02442): Rigid fill-in-the-blank syntax scaffolds
 *    rescue ~7B models from 18-34% structural failure, but cause diversity & structural collapse on
 *    frontier/larger models (Gemini 4 Neon, 14B-32B+ on Colab). Autonomy therefore scales with tier.
 * 4. Qi et al. 2026 (ACL 2026, DOI:10.18653/v1/2026.acl-long.1336), Zhang et al. 2026 (DualMem,
 *    arXiv:2612.06745), Fang et al. 2026 (ZifaMem, arXiv:2607.17564), & Liu et al. 2025 (CHI 2025,
 *    arXiv:2501.00383): Decoupling invariant character identity (L) from session rapport/motifs (M)
 *    and short-term device drift-suppression + covert subtext (S) boosts coherence +16-84% and
 *    worldview recall 0.42 -> 0.73.
 */

import {
  AUTONOMY_MODES,
  type AutonomyMode,
  type MoodStyle,
  type ProviderKind,
  type ResolvedAutonomyMode,
  type SessionMotif,
} from '../types.js';
import { sanitizeForPrompt } from '../validators.js';
import { getCharacterProfile } from './registry.js';

const LARGE_MODEL_RE = /\b(?:1[4-9]|[2-9]\d|\d{3,})b\b|^gemini-|^gemma-4-(?:26b|31b)/i;

const MOTIF_STOPWORDS = new Set([
  'about', 'after', 'again', 'always', 'another', 'around', 'because', 'before', 'being',
  'between', 'build', 'built', 'called', 'calls', 'check', 'class', 'clean', 'code', 'could',
  'error', 'every', 'failed', 'fails', 'file', 'files', 'first', 'fixed', 'Found', 'found',
  'function', 'going', 'great', 'issue', 'lines', 'local', 'logic', 'looks', 'makes', 'maybe',
  'model', 'never', 'other', 'patch', 'point', 'quick', 'right', 'route', 'seems', 'server',
  'setup', 'small', 'still', 'stuff', 'tests', 'their', 'there', 'these', 'thing', 'things',
  'think', 'three', 'throw', 'times', 'today', 'tried', 'trying', 'under', 'using', 'value',
  'where', 'which', 'while', 'works', 'world', 'would', 'write', 'wrote',
]);

export function getEnvAutonomyMode(): AutonomyMode {
  const raw = process.env.SENSOR_HUMOR_AUTONOMY?.trim().toLowerCase();
  if (raw && (AUTONOMY_MODES as readonly string[]).includes(raw)) {
    return raw as AutonomyMode;
  }
  return 'auto';
}

/**
 * Resolve scale-appropriate character autonomy:
 *   - 'skeleton': strict v1/v2 surface template only (regression baseline)
 *   - 'guided':   keeps 7B structural anchor + injects 5-layer character psyche, rapport & device rotation
 *   - 'autonomous': full character-driven freedom for frontier (gemini-4-neon) & >=14B (Colab/local) models
 */
export function resolveAutonomyMode(opts: {
  sessionMode?: AutonomyMode;
  provider?: ProviderKind;
  model?: string;
} = {}): ResolvedAutonomyMode {
  const explicit = opts.sessionMode && opts.sessionMode !== 'auto'
    ? opts.sessionMode
    : getEnvAutonomyMode();
  if (explicit !== 'auto') return explicit;

  const provider = opts.provider ?? 'ollama';
  const model = opts.model ?? '';
  if (provider === 'neon') return 'autonomous';
  if (provider === 'colab') {
    return /\b[1-8]b\b/i.test(model) ? 'guided' : 'autonomous';
  }
  if (LARGE_MODEL_RE.test(model)) return 'autonomous';
  return 'guided';
}

/** Longitudinal rapport stage derived from turn depth (Fang et al. 2026 multi-turn affect arc). */
export function rapportStageForTurn(turn: number): { label: string; guidance: string } {
  if (turn <= 3) {
    return {
      label: 'sizing-up',
      guidance: 'Early session: observant newcomer sizing up this codebase with sharp first impressions.',
    };
  }
  if (turn <= 9) {
    return {
      label: 'accomplice',
      guidance: 'Mid-session accomplice: you have watched a few turns now — speak with familiar shorthand, zero pleasantries.',
    };
  }
  return {
    label: 'veteran-copilot',
    guidance: 'Late-session veteran co-pilot: you know their recurring habits well; dry callbacks and subtle "here we go again" recognition land hardest.',
  };
}

/**
 * Extract 1-3 salient technical motifs (identifiers, subsystems, recurring failure nouns) from
 * caller text so Session can build longitudinal character memory without an extra LLM round-trip.
 */
export function extractInputMotifs(text: string): string[] {
  const clean = sanitizeForPrompt(text).toLowerCase();
  const tokens = clean.match(/[a-z][a-z0-9_-]{3,24}/g) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tok of tokens) {
    if (MOTIF_STOPWORDS.has(tok)) continue;
    if (/^\d+$/.test(tok)) continue;
    if (!seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
      if (out.length >= 3) break;
    }
  }
  return out;
}

/**
 * Pick recommended rhetorical devices from the character's 5-layer profile while suppressing
 * the devices used on the last few turns (Qi et al. 2026 drift/repetition suppression).
 */
export function selectFreshDevices(
  mood: MoodStyle,
  recentDevices: readonly string[],
  count = 3,
): { recommended: Array<{ name: string; note?: string }>; suppressed: string[] } {
  const profile = getCharacterProfile(mood);
  const recentSet = new Set(recentDevices.slice(-3).map((d) => d.toLowerCase()));
  const sorted = [...profile.layers.rhetoric.devices].sort((a, b) => b.weight - a.weight);

  const fresh = sorted.filter((d) => !recentSet.has(d.name.toLowerCase()));
  const pool = fresh.length >= count ? fresh : sorted;
  return {
    recommended: pool.slice(0, count).map((d) => ({ name: d.name, note: d.note })),
    suppressed: [...recentSet],
  };
}

export interface CharacterPromptContext {
  mood: MoodStyle;
  autonomy: ResolvedAutonomyMode;
  turn: number;
  recentDevices: readonly string[];
  motifs: readonly SessionMotif[];
  characterDirection?: string;
  callDirection?: string;
  forSidekickReact?: boolean;
}

/**
 * Build the runtime Character Acting Brief from the 5-layer Character Voice Model.
 * In 'skeleton' mode with no custom direction, returns '' so frozen v1 behavior is untouched.
 */
export function buildCharacterActingBrief(ctx: CharacterPromptContext): string {
  const customDir = [ctx.characterDirection, ctx.callDirection]
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .map((s) => sanitizeForPrompt(s))
    .join(' | ');

  if (ctx.autonomy === 'skeleton') {
    return customDir ? `\nDIRECTOR NOTE (honor within mood voice): ${customDir}` : '';
  }

  const profile = getCharacterProfile(ctx.mood);
  const psyche = profile.layers.psyche;
  const warmth = psyche.warmth?.position ?? 0.5;
  const repression = psyche.repression?.position ?? 0.5;
  const filter = psyche.filter;
  const threshold = filter?.refines?.suppression_threshold?.position ?? filter?.position ?? 0.5;
  const tell = profile.layers.delivery.the_tell;
  const rapport = rapportStageForTurn(ctx.turn);
  const { recommended, suppressed } = selectFreshDevices(ctx.mood, ctx.recentDevices, 3);

  const deviceLines = recommended
    .map((d) => `  • ${d.name}${d.note ? ` — ${d.note}` : ''}`)
    .join('\n');

  const recurringMotifs = ctx.motifs
    .filter((m) => m.count >= 2)
    .slice(0, 3)
    .map((m) => `"${sanitizeForPrompt(m.motif)}" (${m.count}x since turn ${m.first_turn})`);

  const autonomyDirective =
    ctx.autonomy === 'autonomous' || ctx.forSidekickReact
      ? `AUTONOMOUS CHARACTER MODE (do NOT write template "jokes"):
- You are an inhabited character with a specific point of view — NOT a joke-vending machine writing setup-punchlines or puns.
- You have full autonomy over surface phrasing: if a sharp fragment, dry suspicion, clinical aside, or withheld punchline lands cleaner than a rigid prefix label, take the better line (except keep zoomer's single CAPS spike when playing zoomer, and chaotic's grounded-fact -> absurd extension).
- Dialogic brevity wins: real human comic reactions average 8–20 words. Never overwrite like a scriptwriter and never slip into polite assistant positivity.`
      : `GUIDED CHARACTER MODE:
- Keep the mood's structural delivery shape, but inhabit the character's real worldview and rotate rhetorical moves so two turns never feel cut from the same stencil.
- React from point-of-view and specificity, not generic "joke" formulas.`;

  const parts: string[] = [
    `CHARACTER VOICE (${profile.label} — ${profile.schema}):`,
    `- Core attitude: ${profile.core_attitude}`,
    `- Interior psyche: warmth=${warmth} (${warmth >= 0.7 ? 'affectionate beneath the bite' : warmth <= 0.25 ? 'genuinely cold, no hidden fondness' : 'concealed warmth under composure'}), repression=${repression}, suppression_threshold=${threshold}.`,
    `- Subtext / what it conceals: ${profile.layers.theme.conceals}.`,
    `- Audience stance: ${profile.layers.stance.relationship}.`,
    ...(tell?.note ? [`- The tell (vocal crack): ${tell.note}`] : []),
    autonomyDirective,
    `RHETORICAL TOOLKIT (choose ONE angle that fits this exact moment):\n${deviceLines}`,
    ...(suppressed.length > 0
      ? [`- Drift suppression: avoid repeating [${suppressed.join(', ')}] used on recent turns.`]
      : []),
    `SESSION RAPPORT (${rapport.label}, turn ${ctx.turn}): ${rapport.guidance}`,
    ...(recurringMotifs.length > 0
      ? [`- Recurring session fixations you've noticed: ${recurringMotifs.join(', ')} — weave in naturally ONLY if relevant.`]
      : []),
    ...(customDir
      ? [`SHOWRUNNER STAGE DIRECTION (active creative brief — honor in-character):\n"${customDir}"`]
      : []),
  ];

  return `\n${parts.join('\n')}`;
}
