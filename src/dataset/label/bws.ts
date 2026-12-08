/**
 * comedic-moods-v0 — Best-Worst Scaling + Bradley-Terry anchor core (Slice 4, decision B).
 *
 * The Slice-4 study-swarm's labeling design is two-layer: a trained scorer over the whole corpus
 * (decision A) validated against a SMALL HUMAN ANCHOR. This module is the anchor's math. The anchor is
 * collected by Best-Worst Scaling — the human sees a small tuple of lines (all the SAME mood) and picks
 * the BEST and WORST embodiment of that mood — because BWS reaches higher reliability than rating scales
 * with far fewer annotations (Kiritchenko & Mohammad 2017, arXiv:1712.01765: split-half ρ 0.98 vs Likert
 * 0.95, ~30% the annotations). Rankings are WITHIN a mood (cross-mood "which embodies its own mood more"
 * is apples-to-oranges), so callers score one mood's lines at a time.
 *
 * Two ways to turn tuple judgments into a per-line ranking:
 *   - `bwsCountScores` — the standard BWS counting score (best−worst)/appearances, a fast, robust ∈[-1,1].
 *   - `fitBradleyTerry` — a Bradley-Terry MLE over the implied pairwise preferences, which handles the
 *     non-transitivity that pairwise/tuple data exhibits (Xu et al. 2025, arXiv:2502.14074: LLM/human
 *     pairwise prefs are significantly non-transitive; a BT model over the comparisons stabilizes the
 *     ranking). `findIntransitiveTriples` surfaces the cycles as a data-quality signal.
 *
 * Pure + deterministic (no RNG, no clock) — every function is a total function of its inputs, so the
 * anchor is replayable and unit-testable. Active/uncertainty tuple selection (Mikhailiuk et al. 2020,
 * arXiv:2004.05691, ~3× fewer comparisons) is the B.2 follow-up in `bws-active.ts`; the interactive
 * labeling CLI is `scripts/label-comedic-moods.ts`.
 */

/** A BWS tuple to present to the human: k line-ids, all from the SAME mood. */
export interface BwsTuple {
  items: string[];
}

/**
 * Canonical, order-independent key for a tuple (its members sorted + joined). Two tuples with the same
 * members in any order share a key — used to dedupe generated tuples and to skip already-judged tuples
 * on resume. One definition so the generator, the active selector, and the labeling CLI agree.
 */
export function tupleKey(items: string[]): string {
  return [...items].sort().join(' ');
}

/** A completed BWS judgment: the human picked `best` and `worst` from `items`. */
export interface BwsJudgment {
  items: string[];
  best: string;
  worst: string;
}

/** A scored/ranked item (higher score = better embodiment). */
export interface Ranked {
  item: string;
  score: number;
}

/**
 * Generate a balanced set of BWS tuples over `items` (one mood's lines). Deterministic: `repeats`
 * cyclic rotations, each chunked into wrap-around windows of size `k`, deduped — so each item appears in
 * several tuples with varied co-members, no RNG. This is a simple balanced design, NOT an optimal BIBD
 * (the honest ceiling); it is enough to give every line several appearances for a stable count/BT score.
 */
export function makeBwsTuples(items: string[], k = 4, repeats = 2): BwsTuple[] {
  if (!Number.isInteger(k) || k < 1) {
    throw new Error(`k must be a positive integer (got ${k})`);
  }
  if (!Number.isInteger(repeats) || repeats < 0) {
    throw new Error(`repeats must be a non-negative integer (got ${repeats})`);
  }
  const n = items.length;
  if (n < k) throw new Error(`need >= ${k} items for a BWS tuple of size ${k} (got ${n})`);
  const tuples: BwsTuple[] = [];
  const seen = new Set<string>();
  for (let r = 0; r < repeats; r++) {
    const rot = items.map((_, i) => items[(i + r) % n]); // cyclic shift by r
    for (let start = 0; start < n; start += k) {
      const window: string[] = [];
      for (let j = 0; j < k; j++) window.push(rot[(start + j) % n]); // k consecutive mod n → all distinct (k<=n)
      const key = tupleKey(window);
      if (!seen.has(key)) {
        seen.add(key);
        tuples.push({ items: window });
      }
    }
  }
  return tuples;
}

/**
 * Standard BWS counting score per item: (times chosen BEST − times chosen WORST) / times it appeared,
 * a value in [-1, 1]. Ranked descending (ties broken by item id for determinism). Items never seen are
 * absent from the result.
 */
export function bwsCountScores(judgments: BwsJudgment[]): Ranked[] {
  const best = new Map<string, number>();
  const worst = new Map<string, number>();
  const appear = new Map<string, number>();
  const inc = (m: Map<string, number>, key: string): void => void m.set(key, (m.get(key) ?? 0) + 1);
  for (const j of judgments) {
    for (const it of j.items) inc(appear, it);
    inc(best, j.best);
    inc(worst, j.worst);
  }
  const scores: Ranked[] = [];
  for (const [it, ap] of appear) {
    scores.push({ item: it, score: ((best.get(it) ?? 0) - (worst.get(it) ?? 0)) / ap });
  }
  return scores.sort((a, b) => b.score - a.score || a.item.localeCompare(b.item));
}

/**
 * Expand one BWS judgment into its implied pairwise preferences [winner, loser]: the BEST beats every
 * other item in the tuple, and every non-best item beats the WORST. For a size-k tuple that is 2k−3
 * preferences (e.g. k=4 → 5).
 */
export function judgmentToPairs(j: BwsJudgment): [string, string][] {
  const pairs: [string, string][] = [];
  for (const o of j.items) if (o !== j.best) pairs.push([j.best, o]); // best > all others (incl. worst)
  for (const o of j.items) if (o !== j.best && o !== j.worst) pairs.push([o, j.worst]); // middles > worst
  return pairs;
}

/** All implied pairwise preferences across a set of judgments. */
export function judgmentsToPairs(judgments: BwsJudgment[]): [string, string][] {
  return judgments.flatMap(judgmentToPairs);
}

/**
 * Fit Bradley-Terry strengths from pairwise preferences via the standard MM (minorization-maximization)
 * update `p_i ← W_i / Σ_j≠i n_ij/(p_i+p_j)`, normalized to sum 1 each step. Deterministic; iterates to a
 * tolerance or a cap. Returns strengths ranked descending (an item that never wins floors near 0).
 */
export function fitBradleyTerry(
  pairs: [string, string][],
  opts: { iterations?: number; tol?: number } = {},
): Ranked[] {
  const { iterations = 200, tol = 1e-10 } = opts;
  const items = [...new Set(pairs.flat())].sort();
  const m = items.length;
  if (m === 0) return [];
  const idx = new Map(items.map((it, i) => [it, i]));
  const W = new Array(m).fill(0); // total wins
  const N = Array.from({ length: m }, () => new Array<number>(m).fill(0)); // comparison counts
  for (const [w, l] of pairs) {
    const wi = idx.get(w)!;
    const li = idx.get(l)!;
    W[wi]++;
    N[wi][li]++;
    N[li][wi]++;
  }
  const p = new Array(m).fill(1 / m);
  for (let iter = 0; iter < iterations; iter++) {
    const np = new Array(m).fill(0);
    for (let i = 0; i < m; i++) {
      let denom = 0;
      for (let j = 0; j < m; j++) if (j !== i && N[i][j] > 0) denom += N[i][j] / (p[i] + p[j]);
      np[i] = denom > 0 ? W[i] / denom : p[i]; // uncompared item keeps its value
    }
    const sum = np.reduce((a, b) => a + b, 0) || 1;
    let maxDelta = 0;
    for (let i = 0; i < m; i++) {
      const v = np[i] / sum;
      maxDelta = Math.max(maxDelta, Math.abs(v - p[i]));
      p[i] = v;
    }
    if (maxDelta < tol) break;
  }
  return items.map((it, i) => ({ item: it, score: p[i] })).sort((a, b) => b.score - a.score || a.item.localeCompare(b.item));
}

/**
 * Find intransitive triples (cycles a≻b≻c≻a) in the MAJORITY-preference graph implied by `pairs`. A
 * cycle means the comparisons cannot be explained by a single ranking — a data-quality flag (Xu 2025).
 * Edges that tie (equal wins both directions) are treated as undetermined and cannot form a cycle.
 */
export function findIntransitiveTriples(pairs: [string, string][]): [string, string, string][] {
  const items = [...new Set(pairs.flat())].sort();
  const wins = new Map<string, number>(); // "i j" → times i beat j
  const key = (i: string, j: string): string => `${i} ${j}`;
  for (const [w, l] of pairs) wins.set(key(w, l), (wins.get(key(w, l)) ?? 0) + 1);
  const prefers = (i: string, j: string): boolean => (wins.get(key(i, j)) ?? 0) > (wins.get(key(j, i)) ?? 0);
  const dir = (i: string, j: string): number => (prefers(i, j) ? 1 : prefers(j, i) ? -1 : 0);

  const cycles: [string, string, string][] = [];
  for (let a = 0; a < items.length; a++)
    for (let b = a + 1; b < items.length; b++)
      for (let c = b + 1; c < items.length; c++) {
        const [x, y, z] = [items[a], items[b], items[c]];
        const xy = dir(x, y);
        const yz = dir(y, z);
        const xz = dir(x, z);
        if (xy === 0 || yz === 0 || xz === 0) continue; // an undetermined edge can't complete a cycle
        // transitive triples have xz consistent with xy+yz; a cycle has xz reversed.
        if ((xy === 1 && yz === 1 && xz === -1) || (xy === -1 && yz === -1 && xz === 1)) cycles.push([x, y, z]);
      }
  return cycles;
}
