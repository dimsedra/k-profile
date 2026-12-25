import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { computeGroupStats, type GroupMemberInput } from "./groups.ts";

const mkMember = (
  id: number,
  stageName: string,
  cats: { vocal: number; rap: number; dance: number; stage: number; visual: number },
  popularity = 85,
  dancePrecision = cats.dance
): GroupMemberInput => ({
  id,
  stageName,
  cats,
  domains: cats,
  dancePrecision,
  ovr: Math.round((cats.vocal + cats.rap + cats.dance + cats.stage + cats.visual) / 5),
  popularity,
});

describe("RFC-001: Group Division-of-Labor Synergy & Coherent Group OVR", () => {
  test("returns null for empty member list", () => {
    assert.equal(computeGroupStats([]), null);
  });

  test("Rap Line carries Group Rap without being dragged down by non-rappers", () => {
    const members = [
      mkMember(1, "Soyeon", { vocal: 83, rap: 95, dance: 83, stage: 92, visual: 76 }, 90),
      mkMember(2, "VocalA", { vocal: 90, rap: 60, dance: 80, stage: 85, visual: 90 }, 88),
      mkMember(3, "VocalB", { vocal: 88, rap: 60, dance: 80, stage: 85, visual: 88 }, 86),
      mkMember(4, "VocalC", { vocal: 85, rap: 60, dance: 80, stage: 84, visual: 86 }, 84),
      mkMember(5, "VisualA", { vocal: 78, rap: 60, dance: 78, stage: 84, visual: 92 }, 82),
    ];
    const stats = computeGroupStats(members, "popularity")!;
    // kRap = round(5 * 0.25) = 1 -> 0.75 * 95 + 0.25 * 67 = 71.25 + 16.75 = 88.0
    assert.ok(Math.abs(stats.cats.rap - 88.0) < 1e-6);
  });

  test("Craft pillars (Vocal, Rap, Dance) are invariant to popularity weights; Stage/Visual respect mode", () => {
    const members = [
      mkMember(1, "UnpopularAce", { vocal: 94, rap: 90, dance: 92, stage: 82, visual: 78 }, 50, 92),
      mkMember(2, "PopularVisual", { vocal: 76, rap: 70, dance: 76, stage: 94, visual: 96 }, 99, 76),
      mkMember(3, "Mid1", { vocal: 82, rap: 75, dance: 82, stage: 84, visual: 84 }, 80, 82),
      mkMember(4, "Mid2", { vocal: 80, rap: 75, dance: 80, stage: 82, visual: 82 }, 80, 80),
    ];
    const popMode = computeGroupStats(members, "popularity")!;
    const eqMode = computeGroupStats(members, "equal")!;

    assert.equal(popMode.cats.vocal, eqMode.cats.vocal);
    assert.equal(popMode.cats.rap, eqMode.cats.rap);
    assert.equal(popMode.cats.dance, eqMode.cats.dance);
    assert.ok(popMode.cats.visual > eqMode.cats.visual);
    assert.ok(popMode.cats.stage > eqMode.cats.stage);
  });

  test("Dance incorporates Bottom-25% Precision Sync Floor (kalgunmu)", () => {
    const tightSync = [
      mkMember(1, "A", { vocal: 80, rap: 80, dance: 90, stage: 85, visual: 85 }, 85, 90),
      mkMember(2, "B", { vocal: 80, rap: 80, dance: 86, stage: 85, visual: 85 }, 85, 86),
      mkMember(3, "C", { vocal: 80, rap: 80, dance: 84, stage: 85, visual: 85 }, 85, 84),
      mkMember(4, "D", { vocal: 80, rap: 80, dance: 82, stage: 85, visual: 85 }, 85, 82),
    ];
    const looseSync = [
      ...tightSync.slice(0, 3),
      mkMember(4, "D", { vocal: 80, rap: 80, dance: 82, stage: 85, visual: 85 }, 85, 62),
    ];
    const tightStats = computeGroupStats(tightSync)!;
    const looseStats = computeGroupStats(looseSync)!;
    assert.ok(tightStats.cats.dance - looseStats.cats.dance > 3.5);
  });

  test("Group OVR matches the weighted 5 group pillars and produces 5 coverage slots", () => {
    const members = [
      mkMember(1, "Karina", { vocal: 85, rap: 87, dance: 89, stage: 91, visual: 96 }, 95),
      mkMember(2, "Winter", { vocal: 92, rap: 79, dance: 86, stage: 90, visual: 93 }, 91),
      mkMember(3, "Ningning", { vocal: 92, rap: 76, dance: 84, stage: 87, visual: 87 }, 89),
      mkMember(4, "Giselle", { vocal: 80, rap: 90, dance: 80, stage: 86, visual: 85 }, 86),
    ];
    const stats = computeGroupStats(members, "popularity")!;
    const expected =
      0.25 * stats.cats.vocal +
      0.25 * stats.cats.dance +
      0.20 * stats.cats.stage +
      0.15 * stats.cats.visual +
      0.15 * stats.cats.rap;
    assert.ok(Math.abs(stats.rawOvr - expected) < 1e-9);
    assert.equal(stats.ovr, Math.round(expected));
    assert.equal(stats.coverage.length, 5);
    assert.equal(stats.coverage.find((c) => c.domain === "visual")?.stageName, "Karina");
    assert.equal(stats.coverage.find((c) => c.domain === "rap")?.stageName, "Giselle");
    const totalPct = stats.contributions.reduce((s, c) => s + c.weightPct, 0);
    assert.equal(totalPct, 100);
  });
});
