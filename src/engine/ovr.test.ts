import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_SUB_KEYS,
  CATEGORIES,
  DEFAULT_CONFIG,
  DOMAIN_MAIN_GATES,
  MULTI_DOMAIN_ARCHETYPES,
  ROLES,
  SIGNATURE_PROFILES,
  categoryScore,
  computeOvr,
  computePopularityContext,
  displayRolesForIdol,
  ovrOf,
  tierOf,
  type CategoryKey,
  type Idol,
} from "./ovr.ts";

const makeUniformAttrs = (v: number): Record<string, number> =>
  Object.fromEntries(ALL_SUB_KEYS.map((k) => [k, v]));

const makeCatAttrs = (cats: Partial<Record<CategoryKey, number>>, fallback = 50): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const k of ALL_SUB_KEYS) {
    const c = k.split(".")[0] as CategoryKey;
    out[k] = cats[c] ?? fallback;
  }
  return out;
};

const makeIdol = (
  attrs: Record<string, number>,
  overrides: Partial<Idol> = {}
): Idol => ({
  id: 1,
  stageName: "Test Idol",
  group: "Test Group",
  gender: "Female",
  generation: 5,
  bio: "",
  popularity: 85,
  roles: [],
  attrs,
  customFields: [],
  ...overrides,
});

describe("RFC-001: 10 Purified Signature Profiles & Pillar Rollup", () => {
  test("defines exactly 10 signature profiles (2 per domain), each summing to 100%", () => {
    assert.equal(SIGNATURE_PROFILES.length, 10);
    for (const domain of ["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]) {
      const domProfs = SIGNATURE_PROFILES.filter((p) => p.domain === domain);
      assert.equal(domProfs.length, 2, `Expected 2 profiles for ${domain}`);
    }
    for (const p of SIGNATURE_PROFILES) {
      const sum = Object.values(p.weights).reduce((a, b) => a + b, 0);
      assert.equal(sum, 100, `Profile ${p.id} weights must sum to 100`);
      for (const key of Object.keys(p.weights)) {
        assert.ok(ALL_SUB_KEYS.includes(key), `Unknown sub-attr key ${key} in ${p.id}`);
      }
    }
  });

  test("ROLES keeps 12 canonical agency billing roles with Leader non-scoring", () => {
    assert.equal(ROLES.length, 12);
    const leader = ROLES.find((r) => r.id === "leader");
    assert.ok(leader);
    assert.equal(leader.family, null);
  });

  test("categoryScore preserves uniform fixed-point and rewards polarized signature peak", () => {
    const danceCat = CATEGORIES.find((c) => c.key === "dance")!;
    const flat = makeIdol(makeUniformAttrs(80));
    assert.equal(categoryScore(flat, danceCat, DEFAULT_CONFIG), 80);

    // Power specialist (Power 94, Flexibility 74, Precision 88, Musicality 88)
    const powerDancer = makeIdol({
      ...makeUniformAttrs(80),
      "dance.precision": 88,
      "dance.power": 94,
      "dance.flexibility": 74,
      "dance.musicality": 88,
    });
    const score = categoryScore(powerDancer, danceCat, DEFAULT_CONFIG);
    // Weighted base = (88*30 + 94*25 + 74*15 + 88*30)/100 = 87.4; 0.8*87.4 + 0.2*94 = 88.72
    assert.ok(Math.abs(score - 88.72) < 1e-6);
  });
});

describe("RFC-001: Zero-Offset A&R OVR & Boundary Stress Tests", () => {
  test("exact identity fixed points for uniform 50, 70, and 80 (drift=0)", () => {
    for (const v of [50, 70, 80]) {
      const b = computeOvr(makeIdol(makeUniformAttrs(v), { popularity: 85 }), DEFAULT_CONFIG);
      assert.ok(Math.abs(b.scoutGrade - v) < 1e-9, `Uniform ${v} should yield scoutGrade ${v}`);
      assert.equal(b.ovr, v);
    }
  });

  test("realistic boundaries: IG model (Visual 99/50) -> Rookie 72; Studio singer (Vocal 99/50) -> Prism 86", () => {
    const igModel = computeOvr(
      makeIdol(makeCatAttrs({ visual: 99 }, 50), { popularity: 85 }),
      DEFAULT_CONFIG
    );
    assert.equal(igModel.ovr, 72);
    assert.equal(tierOf(igModel.ovr), "rookie");

    const studioSinger = computeOvr(
      makeIdol(makeCatAttrs({ vocal: 99 }, 50), { popularity: 85 }),
      DEFAULT_CONFIG
    );
    assert.equal(studioSinger.ovr, 86);
    assert.equal(tierOf(studioSinger.ovr), "prism");
  });

  test("elite Main Vocalist without rap is rewarded (Holo 91), not dragged down below flat 80", () => {
    const vocalCarry = computeOvr(
      makeIdol(makeCatAttrs({ vocal: 94, stage: 84, visual: 84, dance: 78, rap: 50 }), { popularity: 85 }),
      DEFAULT_CONFIG
    );
    const flat80 = computeOvr(
      makeIdol(makeUniformAttrs(80), { popularity: 85 }),
      DEFAULT_CONFIG
    );
    assert.equal(vocalCarry.ovr, 91);
    assert.ok(vocalCarry.ovr > flat80.ovr);
  });

  test("strictly monotonic over 2,000 random mutations for both OVR and active archetype domains", () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let t = 0; t < 2000; t++) {
      const attrs: Record<string, number> = {};
      for (const k of ALL_SUB_KEYS) attrs[k] = 50 + Math.floor(rand() * 49);
      const before = computeOvr(makeIdol(attrs), DEFAULT_CONFIG);
      const key = ALL_SUB_KEYS[Math.floor(rand() * ALL_SUB_KEYS.length)];
      const delta = 1 + Math.floor(rand() * 12);
      const next = { ...attrs, [key]: Math.min(99, attrs[key] + delta) };
      const after = computeOvr(makeIdol(next), DEFAULT_CONFIG);

      assert.ok(after.rawOvr >= before.rawOvr - 1e-9, `OVR dropped on +${delta} to ${key}`);
      for (const d of before.archetype.activeDomains) {
        assert.ok(
          after.archetype.activeDomains.includes(d),
          `Active domain ${d} disappeared on +${delta} to ${key}`
        );
      }
    }
  });

  test("fixed popularity anchor (85) does not drift when catalog median changes; driftMax=0 disables drift", () => {
    const idol = makeIdol(makeUniformAttrs(85), { popularity: 95 });
    const ctxLow = computePopularityContext([{ popularity: 60 }, { popularity: 65 }]);
    const ctxHigh = computePopularityContext([{ popularity: 90 }, { popularity: 95 }]);
    const a = computeOvr(idol, DEFAULT_CONFIG, ctxLow);
    const b = computeOvr(idol, DEFAULT_CONFIG, ctxHigh);
    assert.equal(a.drift, b.drift);
    assert.ok(Math.abs(a.drift - 1.0) < 1e-9);

    const pure = computeOvr(idol, { ...DEFAULT_CONFIG, driftMax: 0 }, ctxLow);
    assert.equal(pure.drift, 0);
    assert.equal(ovrOf(idol, { ...DEFAULT_CONFIG, driftMax: 0 }), Math.round(pure.scoutGrade));
  });

  test("fails fast on invalid EngineConfig drift values", () => {
    const idol = makeIdol(makeUniformAttrs(80));
    assert.throws(() => computeOvr(idol, { ...DEFAULT_CONFIG, driftMax: -1 }));
    assert.throws(() => computeOvr(idol, { ...DEFAULT_CONFIG, driftNeutral: 40 }));
    assert.throws(() => computeOvr(idol, { ...DEFAULT_CONFIG, driftNeutral: 99 }));
  });
});

describe("RFC-001: Earned Build Archetypes, Natural Roles & Scouting Signals", () => {
  test("distinguishes Prospect (<82), Core (>=82), 10 Specialists, 25 Multi-Domain, Five-Tool, and Hexagonal Ace", () => {
    assert.equal(Object.keys(MULTI_DOMAIN_ARCHETYPES).length, 25);

    const prospect = computeOvr(makeIdol(makeUniformAttrs(75)), DEFAULT_CONFIG);
    assert.equal(prospect.archetype.tier, "prospect");
    assert.ok(prospect.archetype.title.startsWith("Prospect · "));

    const core = computeOvr(
      makeIdol(makeCatAttrs({ vocal: 84, dance: 84, stage: 85, visual: 85, rap: 78 })),
      DEFAULT_CONFIG
    );
    assert.equal(core.archetype.tier, "core");
    assert.ok(core.archetype.title.startsWith("Core "));

    const sonicSiren = computeOvr(
      makeIdol({
        ...makeUniformAttrs(75),
        "vocal.tone": 95,
        "vocal.stability": 88,
        "vocal.technique": 84,
        "stage.expression": 88,
      }),
      DEFAULT_CONFIG
    );
    assert.equal(sonicSiren.archetype.tier, "specialist");
    assert.equal(sonicSiren.archetype.title, "Tone Vocalist");

    // 5/5 domains active below OVR 90 -> Five-Tool All-Rounder (low pop keeps OVR < 90)
    const fiveTool = computeOvr(
      makeIdol(
        makeCatAttrs({
          vocal: DOMAIN_MAIN_GATES.vocal,
          rap: DOMAIN_MAIN_GATES.rap,
          dance: DOMAIN_MAIN_GATES.dance,
          stage: DOMAIN_MAIN_GATES.stage,
          visual: DOMAIN_MAIN_GATES.visual,
        }),
        { popularity: 70 }
      ),
      DEFAULT_CONFIG
    );
    assert.equal(fiveTool.archetype.tier, "fiveTool");
    assert.equal(fiveTool.archetype.title, "Five-Tool All-Rounder");

    // 5-tool all-rounder receives meaningful multi-role bonus over 2-skill specialist
    const specialist = computeOvr(
      makeIdol(makeCatAttrs({ vocal: 90, visual: 89, stage: 84, dance: 76, rap: 72 })),
      DEFAULT_CONFIG
    );
    const allRounder = computeOvr(
      makeIdol(makeCatAttrs({ vocal: 90, visual: 89, stage: 86, dance: 86, rap: 84 })),
      DEFAULT_CONFIG
    );
    assert.ok(allRounder.flexBonus - specialist.flexBonus >= 1.2);
    assert.ok(allRounder.ovr > specialist.ovr);

    // 5/5 domains active at OVR >= 90 -> Hexagonal Ace
    const hexAce = computeOvr(
      makeIdol(makeCatAttrs({ vocal: 92, rap: 86, dance: 92, stage: 92, visual: 92 }), { popularity: 92 }),
      DEFAULT_CONFIG
    );
    assert.equal(hexAce.archetype.tier, "hexagonal");
    assert.equal(hexAce.archetype.title, "Hexagonal Ace");
  });

  test("displayRolesForIdol never shows Leader as Primary Role and falls back to Natural Roles when official roles empty", () => {
    const attrs = makeCatAttrs({ vocal: 92, stage: 88, visual: 84, dance: 80, rap: 70 });
    const leaderOnly = makeIdol(attrs, { roles: ["leader"] });
    const b = computeOvr(leaderOnly, DEFAULT_CONFIG);
    const disp = displayRolesForIdol(leaderOnly, b);
    assert.equal(disp.isLeader, true);
    assert.equal(disp.source, "scouted");
    assert.equal(disp.primaryLabel, "Main Vocal");
    assert.equal(disp.chips[0], "Leader");
    assert.equal(disp.chips[1], "Main Vocal");

    const leaderPlusOfficial = makeIdol(attrs, { roles: ["leader", "mainVocal", "visual"] });
    const dispOff = displayRolesForIdol(leaderPlusOfficial, b);
    assert.equal(dispOff.source, "official");
    assert.equal(dispOff.primaryLabel, "Main Vocalist");
  });

  test("charismatic non-rapper (Stage 95, Rap 78) never receives a Rapper natural role", () => {
    const idol = makeIdol(
      makeCatAttrs({ vocal: 90, stage: 95, visual: 92, dance: 86, rap: 78 }),
      { popularity: 90 }
    );
    const b = computeOvr(idol, DEFAULT_CONFIG);
    assert.equal(b.naturalRoles.some((r) => r.domain === "rap"), false);
  });

  test("surfaces Hidden Gem, Live Ironclad, and Underutilized Talent signals accurately", () => {
    const idol = makeIdol(
      {
        ...makeCatAttrs({ vocal: 92, dance: 88, stage: 86, visual: 91, rap: 75 }),
        "vocal.stability": 90,
        "dance.precision": 88,
      },
      { popularity: 78, roles: ["subVocalist"] }
    );
    const b = computeOvr(idol, DEFAULT_CONFIG);
    const ids = b.signals.map((s) => s.id);
    assert.ok(ids.includes("hiddenGem"));
    assert.ok(ids.includes("liveIronclad"));
    assert.ok(ids.includes("underutilized"));
  });
});
