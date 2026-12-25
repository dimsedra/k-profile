/* ------------------------------------------------------------------ */
/* K-Profile Unified A&R Scouting Engine (RFC-001)                     */
/*                                                                     */
/* Layer 1  Pillar Display Scores: 80% weighted base + 20% signature   */
/*          peak per category (monotonic, zero inflation on flat).     */
/* Layer 2  10 Purified Signature Profiles (2 contrasting styles per   */
/*          domain, 80-90% pure) -> 5 Domain Fit scores & Squad Tiers. */
/* Layer 3  Zero-Offset A&R OVR: 35% PeakWeapon + 30% BestCraft +      */
/*          20% StarAura + 15% LiveFloor + additive FlexBonus (>87).   */
/* Layer 4  Fixed Popularity Anchor Drift (neutral 85, ±driftMax).     */
/* Unified  Earned Build Archetypes (domain-calibrated gates, strictly */
/*          monotonic), Natural Scouted Roles, & A&R Scouting Signals. */
/* ------------------------------------------------------------------ */

export type Gender = "Male" | "Female";
export type CategoryKey = "vocal" | "rap" | "dance" | "stage" | "visual";
export type RoleFamily = "vocal" | "rap" | "dance" | "visual" | "center";
export type SquadTier = "main" | "lead" | "sub";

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
  family: RoleFamily | null;
}

export const ROLES: RoleDef[] = [
  { id: "mainVocal", label: "Main Vocalist", family: "vocal" },
  { id: "leadVocal", label: "Lead Vocalist", family: "vocal" },
  { id: "subVocalist", label: "Sub Vocalist", family: "vocal" },
  { id: "mainRapper", label: "Main Rapper", family: "rap" },
  { id: "leadRapper", label: "Lead Rapper", family: "rap" },
  { id: "subRapper", label: "Sub Rapper", family: "rap" },
  { id: "mainDancer", label: "Main Dancer", family: "dance" },
  { id: "leadDancer", label: "Lead Dancer", family: "dance" },
  { id: "subDancer", label: "Sub Dancer", family: "dance" },
  { id: "visual", label: "Visual", family: "visual" },
  { id: "center", label: "Center", family: "center" },
  { id: "leader", label: "Leader", family: null },
];

export const NON_SCORING_ROLES = ["leader"];

export const roleLabel = (id: string) =>
  ROLES.find((r) => r.id === id)?.label ?? id;

/* --------------------- 10 Purified Signature Profiles --------------------- */

export type SignatureProfileId =
  | "vocalPowerhouse"
  | "sonicSiren"
  | "flowArchitect"
  | "stageIgniter"
  | "choreoDynamo"
  | "grooveStylist"
  | "fancamCenterpiece"
  | "crowdCommander"
  | "visualMuse"
  | "conceptChameleon";

export interface SignatureProfileDef {
  id: SignatureProfileId;
  label: string;
  domain: CategoryKey;
  description: string;
  weights: Record<string, number>;
}

export const SIGNATURE_PROFILES: SignatureProfileDef[] = [
  {
    id: "vocalPowerhouse",
    label: "Power Vocalist",
    domain: "vocal",
    description: "Strong vocal technique, wide range, and live stability — built for choruses and high notes.",
    weights: { "vocal.technique": 40, "vocal.range": 35, "vocal.stability": 25 },
  },
  {
    id: "sonicSiren",
    label: "Tone Vocalist",
    domain: "vocal",
    description: "Distinctive vocal color and steady live tone — shines on intros and signature killing parts.",
    weights: { "vocal.tone": 45, "vocal.stability": 30, "vocal.technique": 25 },
  },
  {
    id: "flowArchitect",
    label: "Technical Rapper",
    domain: "rap",
    description: "Fast, intricate flow and crisp diction — built for demanding rap verses.",
    weights: { "rap.speed": 35, "rap.flow": 35, "rap.diction": 20, "rap.delivery": 10 },
  },
  {
    id: "stageIgniter",
    label: "Hype Rapper",
    domain: "rap",
    description: "Bold delivery and punchy attitude that brings energy and edge to every verse.",
    weights: { "rap.delivery": 50, "rap.flow": 25, "rap.diction": 15, "rap.speed": 10 },
  },
  {
    id: "choreoDynamo",
    label: "Power Dancer",
    domain: "dance",
    description: "Explosive, sharp, high-impact movement — leads demanding dance breaks.",
    weights: { "dance.power": 40, "dance.precision": 35, "dance.musicality": 25 },
  },
  {
    id: "grooveStylist",
    label: "Groove Dancer",
    domain: "dance",
    description: "Fluid lines, musicality, and body control — makes choreography look effortless.",
    weights: { "dance.musicality": 40, "dance.flexibility": 35, "dance.precision": 25 },
  },
  {
    id: "fancamCenterpiece",
    label: "Stage Center",
    domain: "stage",
    description: "Natural focal point with strong charisma, facial expressions, and camera pull.",
    weights: { "stage.charisma": 40, "stage.expression": 35, "visual.camera": 15, "stage.energy": 10 },
  },
  {
    id: "crowdCommander",
    label: "Live Performer",
    domain: "stage",
    description: "High-energy concert performer who connects with fans and lifts the whole room.",
    weights: { "stage.engagement": 40, "stage.energy": 35, "stage.charisma": 25 },
  },
  {
    id: "visualMuse",
    label: "Classic Visual",
    domain: "visual",
    description: "Balanced facial harmony, striking proportions, and effortless camera presence.",
    weights: { "visual.harmony": 45, "visual.silhouette": 35, "visual.camera": 20 },
  },
  {
    id: "conceptChameleon",
    label: "Concept Visual",
    domain: "visual",
    description: "Pulls off any comeback styling, visual concept, and editorial mood on camera.",
    weights: { "visual.styling": 45, "visual.camera": 30, "visual.silhouette": 25 },
  },
];

/** Domain-calibrated standout gates for Natural Scouted Roles (Main / Lead) */
export const DOMAIN_ROLE_GATES: Record<CategoryKey, { main: number; lead: number }> = {
  vocal: { main: 88, lead: 84 },
  rap: { main: 86, lead: 83 },
  dance: { main: 88, lead: 84 },
  stage: { main: 90, lead: 87 },
  visual: { main: 91, lead: 88 },
};

/** Domain-calibrated active gates for Earned Build Archetypes */
export const DOMAIN_MAIN_GATES: Record<CategoryKey, number> = {
  vocal: 85,
  rap: 84,
  dance: 85,
  stage: 89,
  visual: 89,
};

export const PILLAR_PEAK_EMPHASIS = 0.2;
/**
 * Progressive multi-role depth slots for 2nd..5th strongest domains:
 * Keeps 2nd skill strict (>87) so 1–2 skill specialists don't inflate,
 * while rewarding true 4-tool & 5-tool all-rounder depth (F4 > 82, F5 > 80).
 */
export const FLEX_SLOTS = [
  { threshold: 87, coef: 0.08 },
  { threshold: 85, coef: 0.08 },
  { threshold: 82, coef: 0.20 },
  { threshold: 80, coef: 0.25 },
] as const;
export const FLEX_CAP = 2.5;
export const CORE_STYLE_MIN = 82;

/* ----------------------------- data types ----------------------------- */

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
  photoPath?: string;
  photoKind?: "image" | "video";
  roles: string[]; // optional official agency billing; Leader is administrative
  attrs: Record<string, number>; // atomic key -> 50..99
  popularity: number; // 0..100 pts
  customFields: CustomField[];
}

export interface EngineConfig {
  /** relative weights per atomic sub-attribute, grouped by category */
  subWeights: Record<CategoryKey, Record<string, number>>;
  /** maximum OVR points popularity can drift, plus or minus (0 = pure A&R scout mode) */
  driftMax: number;
  /** neutral popularity anchor: fixed 50..95 (default 85), or null for catalog true median */
  driftNeutral: number | null;
  /** how members pull group stage/visual stats: by popularity or equal */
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
  driftMax: 1.5,
  driftNeutral: 85,
  groupWeightMode: "popularity",
};

/* ----------------------- Earned Build Archetypes ----------------------- */

export interface ArchetypeDef {
  title: string;
  description: string;
}

/** 25 curated multi-domain stage personas (2–4 active domains) */
export const MULTI_DOMAIN_ARCHETYPES: Record<string, ArchetypeDef> = {
  // Dual Focus (10)
  "vocal+rap": {
    title: "Melodic Rapper",
    description: "Seamlessly blends melodic vocal delivery with sharp, articulate rap verses.",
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
    description: "Explosive performer driving high-tempo tracks through fierce rap flows and sharp dance moves.",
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

  // Triple Threat (10)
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

  // Quad Focus (5)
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
};

export const HEXAGONAL_ACE_DEF: ArchetypeDef = {
  title: "Hexagonal Ace",
  description: "Rare generational unicorn excelling across all five idol domains at Holo caliber with no weak side.",
};

export const FIVE_TOOL_DEF: ArchetypeDef = {
  title: "Five-Tool All-Rounder",
  description: "Complete utility performer clearing Main-level standards in every single domain across the lineup.",
};

export interface ArchetypeResult {
  key: string;
  title: string;
  subtitle: string | null;
  description: string;
  activeDomains: CategoryKey[];
  tier: "hexagonal" | "fiveTool" | "multi" | "specialist" | "core" | "prospect";
}

/* ----------------------------- math ------------------------------- */

const weightedMean = (pairs: [number, number][]) => {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) return 0;
  return pairs.reduce((s, [v, w]) => s + v * w, 0) / total;
};

/** Layer 1 — parent category display score: 80% weighted base + 20% signature peak */
export function categoryScore(idol: Idol, cat: CategoryDef, cfg: EngineConfig): number {
  const weights = cfg.subWeights[cat.key];
  const values = cat.subs.map((s) => idol.attrs[s.key] ?? 50);
  const base = weightedMean(cat.subs.map((s, i) => [values[i], weights[s.key] ?? 1]));
  const peak = Math.max(...values);
  return (1 - PILLAR_PEAK_EMPHASIS) * base + PILLAR_PEAK_EMPHASIS * peak;
}

export function categoryScores(idol: Idol, cfg: EngineConfig): Record<CategoryKey, number> {
  const out = {} as Record<CategoryKey, number>;
  for (const cat of CATEGORIES) out[cat.key] = categoryScore(idol, cat, cfg);
  return out;
}

export interface DomainFit {
  domain: CategoryKey;
  score: number;
  profileId: SignatureProfileId;
  profileLabel: string;
  mainGate: number;
  isActive: boolean;
  tier: SquadTier | null;
}

export interface NaturalRole {
  domain: CategoryKey;
  tier: SquadTier;
  label: string;
  score: number;
  profileId: SignatureProfileId;
  profileLabel: string;
}

export interface ScoutingSignal {
  id: "hiddenGem" | "liveIronclad" | "underutilized";
  label: string;
  detail: string;
}

const NATURAL_ROLE_LABELS: Record<CategoryKey, Record<SquadTier, string>> = {
  vocal: { main: "Main Vocal", lead: "Lead Vocal", sub: "Sub Vocal" },
  rap: { main: "Main Rapper", lead: "Lead Rapper", sub: "Sub Rapper" },
  dance: { main: "Main Dancer", lead: "Lead Dancer", sub: "Sub Dancer" },
  stage: { main: "Main Center", lead: "Center Line", sub: "Stage Support" },
  visual: { main: "Main Visual", lead: "Visual Line", sub: "Visual Support" },
};

function domainSquadTier(domain: CategoryKey, roundedScore: number): SquadTier | null {
  const { main, lead } = DOMAIN_ROLE_GATES[domain];
  if (roundedScore >= main) return "main";
  if (roundedScore >= lead) return "lead";
  return null;
}

function officialCoversDomain(roles: string[], domain: CategoryKey): boolean {
  const map: Record<CategoryKey, string[]> = {
    vocal: ["mainVocal", "leadVocal"],
    rap: ["mainRapper", "leadRapper"],
    dance: ["mainDancer", "leadDancer"],
    stage: ["center"],
    visual: ["visual"],
  };
  return roles.some((r) => map[domain].includes(r));
}

export interface PopularityContext {
  median: number;
  halfSpan: number;
}

export function computePopularityContext(
  idols: readonly Pick<Idol, "popularity">[]
): PopularityContext {
  if (idols.length === 0) return { median: 85, halfSpan: 15 };
  const sorted = idols.map((i) => i.popularity).sort((a, b) => a - b);
  const n = sorted.length;
  const median =
    n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const halfSpan = Math.max(sorted[n - 1] - median, median - sorted[0]);
  return { median, halfSpan };
}

export interface OvrBreakdown {
  cats: Record<CategoryKey, number>;
  profileScores: Record<SignatureProfileId, number>;
  /** All 5 domains ranked best-first with winning signature profile & squad grade */
  domainFits: DomainFit[];
  /** Unordered lookup map of the 5 domain scores */
  domains: Record<CategoryKey, number>;
  /** Single highest-scoring signature profile across all 10 profiles */
  topProfile: { id: SignatureProfileId; label: string; domain: CategoryKey; score: number };
  /** Auto-scouted natural lineup roles (Main / Lead / Sub), sorted best-first */
  naturalRoles: NaturalRole[];
  peakWeapon: number;
  bestCraft: number;
  starAura: number;
  liveFloor: number;
  coreBase: number;
  flexBonus: number;
  scoutGrade: number;
  popularityNeutral: number;
  drift: number;
  rawOvr: number;
  ovr: number;
  archetype: ArchetypeResult;
  signals: ScoutingSignal[];
}

export function computeOvr(
  idol: Idol,
  cfg: EngineConfig,
  popCtx?: PopularityContext
): OvrBreakdown {
  if (
    cfg.driftNeutral !== null &&
    (!Number.isFinite(cfg.driftNeutral) || cfg.driftNeutral < 50 || cfg.driftNeutral > 95)
  ) {
    throw new Error("Invalid driftNeutral in EngineConfig");
  }
  if (!Number.isFinite(cfg.driftMax) || cfg.driftMax < 0) {
    throw new Error("Invalid driftMax in EngineConfig");
  }

  // Layer 1 — 5 parent pillar scores for radar & tables
  const cats = categoryScores(idol, cfg);

  // Layer 2 — 10 Purified Signature Profiles -> 5 Domain Fits
  const profileScores = {} as Record<SignatureProfileId, number>;
  for (const prof of SIGNATURE_PROFILES) {
    let sum = 0;
    let wtSum = 0;
    for (const [k, wt] of Object.entries(prof.weights)) {
      sum += (idol.attrs[k] ?? 50) * wt;
      wtSum += wt;
    }
    profileScores[prof.id] = wtSum > 0 ? sum / wtSum : 50;
  }

  const domains = {} as Record<CategoryKey, number>;
  const domainFits: DomainFit[] = (["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]).map(
    (domain) => {
      const candidates = SIGNATURE_PROFILES.filter((p) => p.domain === domain).sort(
        (a, b) => profileScores[b.id] - profileScores[a.id]
      );
      const best = candidates[0];
      const score = profileScores[best.id];
      const rounded = Math.round(score);
      const mainGate = DOMAIN_MAIN_GATES[domain];
      domains[domain] = score;
      return {
        domain,
        score,
        profileId: best.id,
        profileLabel: best.label,
        mainGate,
        isActive: rounded >= mainGate,
        tier: domainSquadTier(domain, rounded),
      };
    }
  );
  domainFits.sort((a, b) => b.score - a.score);

  const topFit = domainFits[0];
  const topProfile = {
    id: topFit.profileId,
    label: topFit.profileLabel,
    domain: topFit.domain,
    score: topFit.score,
  };

  // Natural Scouted Roles: standout Main / Lead only (no Sub spam; 1 clean fallback if 0 standout)
  const naturalRoles: NaturalRole[] = [];
  for (const fit of domainFits) {
    if (!fit.tier) continue;
    naturalRoles.push({
      domain: fit.domain,
      tier: fit.tier,
      label: NATURAL_ROLE_LABELS[fit.domain][fit.tier],
      score: fit.score,
      profileId: fit.profileId,
      profileLabel: fit.profileLabel,
    });
  }
  if (naturalRoles.length === 0) {
    naturalRoles.push({
      domain: topFit.domain,
      tier: "sub",
      label: NATURAL_ROLE_LABELS[topFit.domain].sub,
      score: topFit.score,
      profileId: topFit.profileId,
      profileLabel: topFit.profileLabel,
    });
  }

  // Layer 3 — Zero-Offset Craft-First A&R OVR
  const peakWeapon = domainFits[0].score;
  const bestCraft = Math.max(domains.vocal, domains.rap, domains.dance);
  const starAura = 0.55 * domains.stage + 0.45 * domains.visual;
  const liveFloor =
    0.5 * (idol.attrs["vocal.stability"] ?? 50) +
    0.5 * (idol.attrs["dance.precision"] ?? 50);

  const coreBase =
    0.35 * peakWeapon + 0.30 * bestCraft + 0.20 * starAura + 0.15 * liveFloor;

  let rawFlex = 0;
  for (let i = 1; i < domainFits.length; i++) {
    const slot = FLEX_SLOTS[i - 1];
    rawFlex += slot.coef * Math.max(0, domainFits[i].score - slot.threshold);
  }
  const flexBonus = Math.min(FLEX_CAP, rawFlex);
  const scoutGrade = coreBase + flexBonus;

  // Layer 4 — Fixed Popularity Anchor Drift (default neutral 85, span 15)
  const ctx = popCtx ?? { median: 85, halfSpan: 15 };
  const popularityNeutral = cfg.driftNeutral === null ? ctx.median : cfg.driftNeutral;
  const driftSpan =
    cfg.driftNeutral === null ? ctx.halfSpan : Math.max(100 - cfg.driftNeutral, 1);
  const drift =
    cfg.driftMax <= 0 || driftSpan <= 0
      ? 0
      : Math.max(
          -cfg.driftMax,
          Math.min(
            cfg.driftMax,
            ((idol.popularity - popularityNeutral) / driftSpan) * cfg.driftMax
          )
        );

  const rawOvr = Math.max(40, Math.min(99, scoutGrade + drift));
  const ovr = Math.round(rawOvr);

  // Earned Build Archetype (strictly monotonic per-domain gates)
  const activeDomains = (["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]).filter(
    (d) => Math.round(domains[d]) >= DOMAIN_MAIN_GATES[d]
  );

  let archetype: ArchetypeResult;
  if (activeDomains.length === 5) {
    if (ovr >= 90) {
      archetype = {
        key: "hexagonalAce",
        title: HEXAGONAL_ACE_DEF.title,
        subtitle: topProfile.label,
        description: HEXAGONAL_ACE_DEF.description,
        activeDomains,
        tier: "hexagonal",
      };
    } else {
      archetype = {
        key: "fiveToolAllRounder",
        title: FIVE_TOOL_DEF.title,
        subtitle: topProfile.label,
        description: FIVE_TOOL_DEF.description,
        activeDomains,
        tier: "fiveTool",
      };
    }
  } else if (activeDomains.length === 0) {
    const isCore = Math.round(topProfile.score) >= CORE_STYLE_MIN;
    archetype = {
      key: isCore ? `core:${topProfile.id}` : `prospect:${topProfile.id}`,
      title: isCore ? `Core ${topProfile.label}` : `Prospect · ${topProfile.label}`,
      subtitle: null,
      description: isCore
        ? `Reliable lineup contributor leaning toward a ${topProfile.label.toLowerCase()} profile across performances.`
        : `Developing talent showing early upside as a ${topProfile.label.toLowerCase()} prospect.`,
      activeDomains,
      tier: isCore ? "core" : "prospect",
    };
  } else if (activeDomains.length === 1) {
    const activeFit = domainFits.find((f) => f.domain === activeDomains[0])!;
    const profDef = SIGNATURE_PROFILES.find((p) => p.id === activeFit.profileId)!;
    archetype = {
      key: `spec:${profDef.id}`,
      title: profDef.label,
      subtitle: null,
      description: profDef.description,
      activeDomains,
      tier: "specialist",
    };
  } else {
    const comboKey = activeDomains.join("+");
    const def = MULTI_DOMAIN_ARCHETYPES[comboKey];
    if (!def) throw new Error(`Unknown multi-domain archetype key: ${comboKey}`);
    archetype = {
      key: comboKey,
      title: def.title,
      subtitle: topProfile.label,
      description: def.description,
      activeDomains,
      tier: "multi",
    };
  }

  // Organic scouting notes (plain everyday wording)
  const signals: ScoutingSignal[] = [];
  if (scoutGrade >= 85 && scoutGrade - idol.popularity >= 6) {
    signals.push({
      id: "hiddenGem",
      label: "Hidden Gem",
      detail: `Skill rating (${scoutGrade.toFixed(1)}) is well ahead of current popularity (${idol.popularity}).`,
    });
  }
  if ((idol.attrs["vocal.stability"] ?? 50) >= 88 && (idol.attrs["dance.precision"] ?? 50) >= 86) {
    signals.push({
      id: "liveIronclad",
      label: "Concert ready",
      detail: `Very steady live performer (${idol.attrs["vocal.stability"]} live stability · ${idol.attrs["dance.precision"]} dance precision).`,
    });
  }
  const nonLeaderOfficial = idol.roles.filter((r) => !NON_SCORING_ROLES.includes(r));
  if (nonLeaderOfficial.length > 0) {
    const missedMains = domainFits.filter(
      (f) => f.tier === "main" && !officialCoversDomain(nonLeaderOfficial, f.domain)
    );
    if (missedMains.length > 0) {
      const topMissed = missedMains[0];
      signals.push({
        id: "underutilized",
        label: "Untapped role",
        detail: `Scores at ${NATURAL_ROLE_LABELS[topMissed.domain].main} level (${Math.round(topMissed.score)}) — not listed in official group roles.`,
      });
    }
  }

  return {
    cats,
    profileScores,
    domainFits,
    domains,
    topProfile,
    naturalRoles,
    peakWeapon,
    bestCraft,
    starAura,
    liveFloor,
    coreBase,
    flexBonus,
    scoutGrade,
    popularityNeutral,
    drift,
    rawOvr,
    ovr,
    archetype,
    signals,
  };
}

export const ovrOf = (idol: Idol, cfg: EngineConfig, popCtx?: PopularityContext) =>
  computeOvr(idol, cfg, popCtx).ovr;

/** Photocard rarity tier by OVR — drives the foil treatment */
export function tierOf(ovr: number): "holo" | "prism" | "core" | "rookie" {
  if (ovr >= 90) return "holo";
  if (ovr >= 85) return "prism";
  if (ovr >= 78) return "core";
  return "rookie";
}

/**
 * Unified Hybrid Fallback role display for PhotoCard & ScoutingTable:
 * - Official non-Leader roles are used when present;
 * - Otherwise auto-falls back to Top 2 Natural Scouted Roles (for Gen 4/5 positionless or Leader-only sheets);
 * - Primary role label always names an on-stage duty (never just "Leader").
 */
export function displayRolesForIdol(
  idol: Pick<Idol, "roles">,
  breakdown: Pick<OvrBreakdown, "naturalRoles" | "topProfile">
): {
  chips: string[];
  primaryLabel: string;
  isLeader: boolean;
  source: "official" | "scouted";
} {
  const isLeader = idol.roles.includes("leader");
  const officialStage = idol.roles.filter((r) => !NON_SCORING_ROLES.includes(r));

  if (officialStage.length > 0) {
    const chips = [
      ...(isLeader ? ["Leader"] : []),
      ...officialStage.map(roleLabel),
    ];
    return {
      chips,
      primaryLabel: roleLabel(officialStage[0]),
      isLeader,
      source: "official",
    };
  }

  const scoutedLabels = breakdown.naturalRoles.slice(0, 2).map((r) => r.label);
  const fallbackPrimary = scoutedLabels[0] ?? breakdown.topProfile.label;
  const chips = [
    ...(isLeader ? ["Leader"] : []),
    ...(scoutedLabels.length > 0 ? scoutedLabels : [breakdown.topProfile.label]),
  ];
  return {
    chips,
    primaryLabel: fallbackPrimary,
    isLeader,
    source: "scouted",
  };
}
