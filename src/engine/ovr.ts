/* ------------------------------------------------------------------ */
/* K-Profile rating engine                                             */
/* Tier 1  Atomic sub-attributes roll up into 5 parent categories.     */
/* Tier 2  5-Pillar Power-Mean (L_p norm):                             */
/*         All 5 pillars contribute equally without a role matrix,     */
/*         using a single peakPower exponent (p) that spotlights       */
/*         strongest pillars while strictly rewarding breadth.         */
/*         Monotonic, no cutoffs, no penalty for versatility.          */
/* Tier 3  Median Popularity Drift: centered on the catalog's true     */
/*         median popularity, bounded by ±driftMax (0 = disabled).     */
/* ------------------------------------------------------------------ */

export type Gender = "Male" | "Female";
export type CategoryKey = "vocal" | "rap" | "dance" | "stage" | "visual";

export interface SubAttrDef {
  key: string;
  label: string;
}

export interface CategoryDef {
  key: CategoryKey;
  label: string;
  subs: SubAttrDef[];
}

export const CATEGORIES: CategoryDef[] = [
  {
    key: "vocal",
    label: "Vocal",
    subs: [
      { key: "vocal.technique", label: "Technique" },
      { key: "vocal.range", label: "Range" },
      { key: "vocal.tone", label: "Tone color" },
      { key: "vocal.stability", label: "Live stability" },
    ],
  },
  {
    key: "rap",
    label: "Rap",
    subs: [
      { key: "rap.flow", label: "Flow" },
      { key: "rap.speed", label: "Speed" },
      { key: "rap.diction", label: "Diction" },
      { key: "rap.delivery", label: "Delivery" },
    ],
  },
  {
    key: "dance",
    label: "Dance",
    subs: [
      { key: "dance.precision", label: "Precision" },
      { key: "dance.power", label: "Power" },
      { key: "dance.flexibility", label: "Flexibility" },
      { key: "dance.musicality", label: "Musicality" },
    ],
  },
  {
    key: "stage",
    label: "Stage Presence",
    subs: [
      { key: "stage.charisma", label: "Charisma" },
      { key: "stage.expression", label: "Expression" },
      { key: "stage.engagement", label: "Fan engagement" },
      { key: "stage.energy", label: "Energy" },
    ],
  },
  {
    key: "visual",
    label: "Visual",
    subs: [
      { key: "visual.harmony", label: "Facial harmony" },
      { key: "visual.silhouette", label: "Silhouette" },
      { key: "visual.styling", label: "Styling range" },
      { key: "visual.camera", label: "Camera presence" },
    ],
  },
];

export const ALL_SUB_KEYS = CATEGORIES.flatMap((c) => c.subs.map((s) => s.key));

export interface RoleDef {
  id: string;
  label: string;
}

/** Display/profile role tags — kept for bios, cards, and filters; never enter OVR math. */
export const ROLES: RoleDef[] = [
  { id: "mainVocal", label: "Main Vocalist" },
  { id: "leadVocal", label: "Lead Vocalist" },
  { id: "subVocalist", label: "Sub Vocalist" },
  { id: "mainRapper", label: "Main Rapper" },
  { id: "leadRapper", label: "Lead Rapper" },
  { id: "subRapper", label: "Sub Rapper" },
  { id: "mainDancer", label: "Main Dancer" },
  { id: "leadDancer", label: "Lead Dancer" },
  { id: "subDancer", label: "Sub Dancer" },
  { id: "visual", label: "Visual" },
  { id: "center", label: "Center" },
  { id: "leader", label: "Leader" },
];

export const roleLabel = (id: string) =>
  ROLES.find((r) => r.id === id)?.label ?? id;

export interface CustomField {
  id: string;
  label: string;
  value: string;
}

export interface Idol {
  id: number;
  stageName: string;
  realName?: string;
  group: string;
  gender: Gender;
  generation: 1 | 2 | 3 | 4 | 5;
  debutYear?: number;
  agency?: string;
  bio: string;
  photo?: string;
  /** storage object path in the idol-cards bucket (Supabase-backed) */
  photoPath?: string;
  photoKind?: "image" | "video";
  roles: string[]; // ranked, index 0 = primary
  attrs: Record<string, number>; // atomic key -> 50..99
  popularity: number; // 0..100 pts
  customFields: CustomField[];
}

export interface EngineConfig {
  /** relative weights per atomic sub-attribute, grouped by category */
  subWeights: Record<CategoryKey, Record<string, number>>;
  /** generalized power-mean exponent p across the 5 pillars (1–32; default 12) */
  peakPower: number;
  /** maximum OVR points popularity can drift, plus or minus (0 = disabled) */
  driftMax: number;
  /** how members pull group combined stats: by popularity or equal */
  groupWeightMode: "popularity" | "equal";
}

export const DEFAULT_CONFIG: EngineConfig = {
  subWeights: {
    vocal: { "vocal.technique": 30, "vocal.range": 20, "vocal.tone": 25, "vocal.stability": 25 },
    rap: { "rap.flow": 30, "rap.speed": 15, "rap.diction": 25, "rap.delivery": 30 },
    dance: { "dance.precision": 30, "dance.power": 25, "dance.flexibility": 15, "dance.musicality": 30 },
    stage: { "stage.charisma": 35, "stage.expression": 25, "stage.engagement": 20, "stage.energy": 20 },
    visual: { "visual.harmony": 30, "visual.silhouette": 30, "visual.styling": 15, "visual.camera": 25 },
  },
  peakPower: 12,
  driftMax: 2,
  groupWeightMode: "popularity",
};

/* ----------------------------- math ------------------------------- */

const weightedMean = (pairs: [number, number][]) => {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) return 0;
  return pairs.reduce((s, [v, w]) => s + v * w, 0) / total;
};

/** Tier 1 — one parent category from its atomic sub-attributes */
export function categoryScore(idol: Idol, cat: CategoryDef, cfg: EngineConfig): number {
  const weights = cfg.subWeights[cat.key];
  return weightedMean(cat.subs.map((s) => [idol.attrs[s.key] ?? 50, weights[s.key] ?? 1]));
}

export function categoryScores(idol: Idol, cfg: EngineConfig): Record<CategoryKey, number> {
  const out = {} as Record<CategoryKey, number>;
  for (const cat of CATEGORIES) out[cat.key] = categoryScore(idol, cat, cfg);
  return out;
}

export interface ArchetypeDef {
  title: string;
  description: string;
}

export interface ArchetypeResult {
  key: string;
  title: string;
  description: string;
  threshold: number;
  activeCategories: CategoryKey[];
}

export const ARCHETYPES: Record<string, ArchetypeDef> = {
  // Lapisan 1: Spesialis Murni (1 Sumbu Aktif — 5 Tipe)
  "vocal": {
    title: "Vocal Maestro",
    description: "Master of vocal technique and tonal expression, anchoring the group's sonic identity.",
  },
  "rap": {
    title: "Wordsmith",
    description: "Rhythm and flow architect, delivering intricate cadences and razor-sharp diction.",
  },
  "dance": {
    title: "Dance Dynamo",
    description: "Kinetic powerhouse with exceptional precision, athleticism, and choreographic execution.",
  },
  "stage": {
    title: "Stage Commander",
    description: "Natural live authority commanding audience focus, group formations, and stage gravity.",
  },
  "visual": {
    title: "Visual Muse",
    description: "Striking aesthetic presence and camera magnetism, embodying the visual concept of the group.",
  },

  // Lapisan 2: Dua Keahlian / Dual Focus (2 Sumbu Aktif — 10 Tipe)
  "vocal+rap": {
    title: "Melodic Rapper",
    description: "Seamlessly blends melodic vocal delivery with fast, articulate rap verses.",
  },
  "vocal+dance": {
    title: "Stage Engine",
    description: "High-stamina live motor executing demanding choreography while preserving vocal stability.",
  },
  "vocal+stage": {
    title: "Vocal Anchor",
    description: "Commanding live vocalist who electrifies the stage with undeniable vocal charisma.",
  },
  "vocal+visual": {
    title: "Visual Siren",
    description: "Enchanting vocal presence paired with irresistible camera charisma and visual elegance.",
  },
  "rap+dance": {
    title: "Rhythm Striker",
    description: "Explosive performer driving high-tempo tracks through aggressive rap flows and sharp dance moves.",
  },
  "rap+stage": {
    title: "Stage Disruptor",
    description: "Bold, unpredictable presence bringing ferocious energy and commanding the stage through rap.",
  },
  "rap+visual": {
    title: "Trendsetter",
    description: "Distinctive stylist with sharp rap cadence, defining the visual and musical edge of the group.",
  },
  "dance+stage": {
    title: "Pacesetter",
    description: "Charismatic lead dancer setting the choreographic standard and driving live energy.",
  },
  "dance+visual": {
    title: "Graceful Performer",
    description: "Mesmerizing dancer pairing fluid lines and precision with striking camera presence.",
  },
  "stage+visual": {
    title: "Centerpiece",
    description: "Magnetic live presence that naturally draws every eye and anchors the stage aesthetic.",
  },

  // Lapisan 3: Tiga Keahlian / Triple Threat (3 Sumbu Aktif — 10 Tipe)
  "vocal+rap+dance": {
    title: "Powerhouse",
    description: "Musical and physical triple threat executing complex vocals, verses, and choreography.",
  },
  "vocal+rap+stage": {
    title: "Frontline Virtuoso",
    description: "Complete musical frontliner dominating live performances through vocal, rap, and stage control.",
  },
  "vocal+rap+visual": {
    title: "Melodic Icon",
    description: "Versatile vocal-rap artist with standout visual appeal and undeniable star aura.",
  },
  "vocal+dance+stage": {
    title: "Showstopper",
    description: "Electric live performer stealing the spotlight with powerhouse vocals and stage mastery.",
  },
  "vocal+dance+visual": {
    title: "Radiant Showman",
    description: "Classic all-around idol packaging polished vocals, graceful dance, and luminous visual appeal.",
  },
  "vocal+stage+visual": {
    title: "Headliner",
    description: "Marquee artist captivating crowds with soaring vocals, stage charisma, and camera presence.",
  },
  "rap+dance+stage": {
    title: "Crowd Igniter",
    description: "Fierce rhythm specialist firing up audiences with blistering flows, hard-hitting moves, and wild energy.",
  },
  "rap+dance+visual": {
    title: "Stage Maverick",
    description: "Free-spirited performer combining street dance, rhythmic rap delivery, and striking visual attitude.",
  },
  "rap+stage+visual": {
    title: "Frontman",
    description: "Charismatic spokesperson and visual center driving the group's sonic and visual identity.",
  },
  "dance+stage+visual": {
    title: "Stage Sensation",
    description: "Visual and choreographic spectacle commanding center stage with dramatic flair.",
  },

  // Lapisan 4: Empat Keahlian / Quad Focus (4 Sumbu Aktif — 5 Tipe)
  "vocal+rap+dance+visual": {
    title: "Technical Prodigy",
    description: "Gifted all-around talent mastering vocals, rap, dance, and visuals across every performance.",
  },
  "vocal+rap+dance+stage": {
    title: "Stage Vanguard",
    description: "Formidable performance leader possessing complete technical command over music, dance, and stagecraft.",
  },
  "vocal+rap+stage+visual": {
    title: "Luminary",
    description: "Radiant artist shining through expressive vocals, rap verses, visual aura, and stage poise.",
  },
  "vocal+dance+stage+visual": {
    title: "Protagonist",
    description: "The quintessential center idol commanding vocal lines, choreography, stage aura, and visual magnetism.",
  },
  "rap+dance+stage+visual": {
    title: "Trailblazer",
    description: "Dynamic pioneer spearheading intense performances with rap precision, dance energy, and visual star power.",
  },

  // Lapisan 5: Sempurna / All Pillars (5 Sumbu Aktif — 1 Tipe)
  "vocal+rap+dance+stage+visual": {
    title: "All-Rounder",
    description: "Unrivaled master excelling across every single pillar of idol craft.",
  },
};

/** Compute 5-axis midrange archetype trait from rounded displayed category scores */
export function computeArchetype(cats: Record<CategoryKey, number>): ArchetypeResult {
  const catKeys = CATEGORIES.map((c) => c.key);
  const rounded = {} as Record<CategoryKey, number>;
  for (const k of catKeys) {
    if (typeof cats[k] !== "number" || !Number.isFinite(cats[k])) {
      throw new Error(`Invalid category score for archetype calculation: ${k}`);
    }
    rounded[k] = Math.round(cats[k]);
  }

  const scores = catKeys.map((k) => rounded[k]);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const threshold = (max + min) / 2;

  const activeCategories = catKeys.filter((k) => rounded[k] >= threshold);
  const key = activeCategories.join("+");

  const def = ARCHETYPES[key];
  if (!def) {
    throw new Error(`Unknown archetype key: ${key}`);
  }

  return {
    key,
    title: def.title,
    description: def.description,
    threshold,
    activeCategories,
  };
}

export interface PopularityContext {
  /** True median popularity across the catalog (neutral point: drift = 0) */
  median: number;
  /** Farthest distance from the median across the catalog: max(max - median, median - min) */
  halfSpan: number;
}

/** Compute the catalog's true median popularity and symmetric outer span. */
export function computePopularityContext(
  idols: readonly Pick<Idol, "popularity">[]
): PopularityContext {
  if (idols.length === 0) {
    return { median: 50, halfSpan: 50 };
  }
  const sorted = idols.map((i) => i.popularity).sort((a, b) => a - b);
  const n = sorted.length;
  const median =
    n % 2 === 1
      ? sorted[(n - 1) / 2]
      : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const halfSpan = Math.max(sorted[n - 1] - median, median - sorted[0]);
  return { median, halfSpan };
}

export interface OvrBreakdown {
  cats: Record<CategoryKey, number>;
  /** All 5 pillars ranked strongest-first with their relative power-mean share */
  pillarWeights: { key: CategoryKey; label: string; score: number; weight: number }[];
  base: number;
  /** Median popularity used as the neutral point for drift */
  popularityMedian: number;
  drift: number;
  rawOvr: number;
  ovr: number;
  /** MBTI-style archetype trait computed from 5 rounded parent categories */
  archetype: ArchetypeResult;
}

/** Full three-tier calculation: 5-Pillar Power-Mean (L_p norm) + Median Popularity Drift */
export function computeOvr(
  idol: Idol,
  cfg: EngineConfig,
  popCtx?: PopularityContext
): OvrBreakdown {
  if (!Number.isFinite(cfg.peakPower) || cfg.peakPower < 1 || cfg.peakPower > 32) {
    throw new Error("Invalid peakPower in EngineConfig");
  }

  const cats = categoryScores(idol, cfg);
  const archetype = computeArchetype(cats);

  // Tier 2 — Generalized Power-Mean (L_p norm) directly on the 5 pillars.
  // Normalizing by max avoids floating-point overflow at high p.
  const entries = CATEGORIES.map((c) => ({
    key: c.key,
    label: c.label,
    score: cats[c.key],
  })).sort((a, b) => b.score - a.score);

  const maxScore = entries[0].score;
  const powTerms = entries.map((e) =>
    maxScore > 0 ? Math.pow(e.score / maxScore, cfg.peakPower) : 1
  );
  const sumPow = powTerms.reduce((s, v) => s + v, 0);
  const base =
    maxScore > 0
      ? maxScore * Math.pow(sumPow / entries.length, 1 / cfg.peakPower)
      : 0;

  const pillarWeights = entries.map((e, i) => ({
    ...e,
    weight: powTerms[i] / sumPow,
  }));

  // Tier 3 — Popularity Drift centered on catalog true median (0 when disabled or flat)
  const ctx = popCtx ?? { median: 50, halfSpan: 50 };
  const drift =
    cfg.driftMax <= 0 || ctx.halfSpan <= 0
      ? 0
      : Math.max(
          -cfg.driftMax,
          Math.min(cfg.driftMax, ((idol.popularity - ctx.median) / ctx.halfSpan) * cfg.driftMax)
        );
  const rawOvr = Math.max(40, Math.min(99, base + drift));
  const ovr = Math.round(rawOvr);

  return {
    cats,
    pillarWeights,
    base,
    popularityMedian: ctx.median,
    drift,
    rawOvr,
    ovr,
    archetype,
  };
}

export const ovrOf = (idol: Idol, cfg: EngineConfig, popCtx: PopularityContext) =>
  computeOvr(idol, cfg, popCtx).ovr;

/** Photocard rarity tier by OVR — drives the foil treatment */
export function tierOf(ovr: number): "holo" | "prism" | "core" | "rookie" {
  if (ovr >= 90) return "holo";
  if (ovr >= 85) return "prism";
  if (ovr >= 78) return "core";
  return "rookie";
}
