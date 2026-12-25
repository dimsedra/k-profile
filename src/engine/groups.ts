import { DOMAIN_ROLE_GATES, type CategoryKey } from "./ovr.ts";

/* ------------------------------------------------------------------ */
/* Group Division-of-Labor Synergy & Coherent Group OVR (RFC-001)      */
/*                                                                     */
/* - Proportional Top-K scales fairly from 3-member to 24-member units */
/* - Craft (Vocal, Rap, Dance) always uses equal ensemble weights      */
/* - Dance includes a Bottom-25% Precision Sync Floor (kalgunmu)       */
/* - Stage & Visual respect the Popularity / Equal weighting toggle    */
/* - Group OVR derives directly from the 5 Division-of-Labor pillars   */
/* ------------------------------------------------------------------ */

export interface GroupMemberInput {
  id: number;
  stageName: string;
  cats: Record<CategoryKey, number>;
  domains: Record<CategoryKey, number>;
  dancePrecision: number;
  ovr: number;
  popularity: number;
}

export interface GroupCoverageSlot {
  domain: CategoryKey;
  roleTitle: string;
  memberId: number;
  stageName: string;
  score: number;
  tier: "main" | "lead" | "gap";
}

export interface GroupStats {
  cats: Record<CategoryKey, number>;
  rawOvr: number;
  ovr: number;
  contributions: { memberId: number; weightPct: number }[];
  coverage: GroupCoverageSlot[];
}

export type GroupWeightMode = "popularity" | "equal";

const COVERAGE_TITLES: Record<CategoryKey, string> = {
  vocal: "Vocal Anchor",
  rap: "Rap Spearhead",
  dance: "Dance Leader",
  stage: "Centerpiece",
  visual: "Visual Muse",
};

const topKMean = (vals: number[], k: number): number => {
  const s = [...vals].sort((a, b) => b - a).slice(0, Math.min(k, vals.length));
  return s.reduce((a, b) => a + b, 0) / s.length;
};

const bottomKMean = (vals: number[], k: number): number => {
  const s = [...vals].sort((a, b) => a - b).slice(0, Math.min(k, vals.length));
  return s.reduce((a, b) => a + b, 0) / s.length;
};

const eqMean = (vals: number[]): number =>
  vals.reduce((a, b) => a + b, 0) / vals.length;

export function computeGroupStats(
  members: GroupMemberInput[],
  mode: GroupWeightMode = "popularity"
): GroupStats | null {
  if (members.length === 0) return null;

  const n = members.length;
  const totalPop = members.reduce((s, m) => s + m.popularity, 0);
  const weights =
    mode === "equal" || totalPop <= 0
      ? members.map(() => 1 / n)
      : members.map((m) => m.popularity / totalPop);

  const weightedMean = (vals: number[]) =>
    vals.reduce((s, v, i) => s + v * weights[i], 0);

  const kRap = Math.max(1, Math.round(n * 0.25));
  const kLine = Math.max(1, Math.round(n * 0.35));
  const kFloor = Math.max(1, Math.floor(n * 0.25));

  const vocVals = members.map((m) => m.cats.vocal);
  const rapVals = members.map((m) => m.cats.rap);
  const dncVals = members.map((m) => m.cats.dance);
  const stgVals = members.map((m) => m.cats.stage);
  const visVals = members.map((m) => m.cats.visual);
  const precVals = members.map((m) => m.dancePrecision);

  const cats: Record<CategoryKey, number> = {
    rap: 0.75 * topKMean(rapVals, kRap) + 0.25 * eqMean(rapVals),
    vocal: 0.60 * topKMean(vocVals, kLine) + 0.40 * eqMean(vocVals),
    dance:
      0.40 * topKMean(dncVals, kLine) +
      0.40 * eqMean(dncVals) +
      0.20 * bottomKMean(precVals, kFloor),
    stage: 0.45 * topKMean(stgVals, kLine) + 0.55 * weightedMean(stgVals),
    visual: 0.45 * topKMean(visVals, kLine) + 0.55 * weightedMean(visVals),
  };

  // Coherent Group OVR directly from the 5 Division-of-Labor pillars
  const rawOvr =
    0.25 * cats.vocal +
    0.25 * cats.dance +
    0.20 * cats.stage +
    0.15 * cats.visual +
    0.15 * cats.rap;
  const ovr = Math.round(rawOvr);

  // Largest remainder so displayed member share percentages total 100
  const raws = weights.map((w) => w * 100);
  const floors = raws.map(Math.floor);
  let assigned = floors.reduce((s, f) => s + f, 0);
  const order = raws
    .map((r, i) => ({ i, frac: r - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (assigned < 100 && order.length > 0) {
    floors[order[k % order.length].i] += 1;
    assigned += 1;
    k += 1;
  }

  // Lineup Coverage Board: best specialist per domain
  const coverage: GroupCoverageSlot[] = (
    ["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]
  ).map((domain) => {
    const best = [...members].sort(
      (a, b) => b.domains[domain] - a.domains[domain] || b.ovr - a.ovr
    )[0];
    const score = best.domains[domain];
    const { main, lead } = DOMAIN_ROLE_GATES[domain];
    const tier: GroupCoverageSlot["tier"] =
      Math.round(score) >= main
        ? "main"
        : Math.round(score) >= lead
          ? "lead"
          : "gap";
    return {
      domain,
      roleTitle: COVERAGE_TITLES[domain],
      memberId: best.id,
      stageName: best.stageName,
      score,
      tier,
    };
  });

  return {
    cats,
    rawOvr,
    ovr,
    contributions: members.map((m, i) => ({
      memberId: m.id,
      weightPct: floors[i],
    })),
    coverage,
  };
}
