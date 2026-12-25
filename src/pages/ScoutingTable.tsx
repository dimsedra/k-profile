import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import {
  CATEGORIES,
  computeOvr,
  displayRolesForIdol,
  ROLES,
  type CategoryKey,
  type Idol,
} from "../engine/ovr";
import { OvrBadge, Portrait, SearchInput, statTone } from "../components/ui";
import { navigate } from "../router";
import { cn } from "../utils/cn";

type Row = {
  idol: Idol;
  cats: Record<CategoryKey, number>;
  rawOvr: number;
  ovr: number;
  primaryRole: string;
  archetype: string;
  archetypeKey: string;
};

type SortKey =
  | "name" | "group" | "gender" | "gen" | "role" | "archetype"
  | "vocal" | "rap" | "dance" | "stage" | "visual"
  | "pop" | "ovr";

interface SortSpec { key: SortKey; dir: 1 | -1 }

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "name", label: "Stage Name" },
  { key: "group", label: "Group" },
  { key: "gender", label: "Gender" },
  { key: "gen", label: "Gen", numeric: true },
  { key: "role", label: "Primary Role" },
  { key: "archetype", label: "Archetype" },
  { key: "vocal", label: "Vocal", numeric: true },
  { key: "rap", label: "Rap", numeric: true },
  { key: "dance", label: "Dance", numeric: true },
  { key: "stage", label: "Stage Presence", numeric: true },
  { key: "visual", label: "Visual", numeric: true },
  { key: "pop", label: "Popularity (pts)", numeric: true },
  { key: "ovr", label: "OVR", numeric: true },
];

function valueOf(row: Row, key: SortKey): string | number {
  switch (key) {
    case "name": return row.idol.stageName.toLowerCase();
    case "group": return row.idol.group.toLowerCase();
    case "gender": return row.idol.gender;
    case "gen": return row.idol.generation;
    case "role": return row.primaryRole.toLowerCase();
    case "archetype": return row.archetype.toLowerCase();
    case "vocal": case "rap": case "dance": case "stage": case "visual":
      return row.cats[key];
    case "pop": return row.idol.popularity;
    case "ovr": return row.rawOvr;
  }
}

const CATEGORIES_KEYS = ["vocal", "rap", "dance", "stage", "visual"] as const;

const ROLE_OPTIONS = ROLES.map((r) => ({ value: r.id, label: r.label }));

const ATTR_OPTIONS = CATEGORIES.flatMap((c) =>
  c.subs.map((s) => ({ key: s.key, label: `${c.label} · ${s.label}` }))
);
const ATTR_KEY_SET = new Set(ATTR_OPTIONS.map((a) => a.key));

interface AttrFilterRule {
  key: string;
  min: number | null;
}

interface TableFilters {
  genders: ("Male" | "Female")[];
  generations: number[];
  roles: string[];
  archetypes: string[];
  groups: string[];
  ovrMin: number | null;
  ovrMax: number | null;
  popMin: number | null;
  catMin: Record<CategoryKey, number | null>;
  attrFilters: AttrFilterRule[];
  search: string;
}

const EMPTY_FILTERS: TableFilters = {
  genders: [],
  generations: [],
  roles: [],
  archetypes: [],
  groups: [],
  ovrMin: null,
  ovrMax: null,
  popMin: null,
  catMin: { vocal: null, rap: null, dance: null, stage: null, visual: null },
  attrFilters: [],
  search: "",
};

const toggleIn = <T,>(list: T[], v: T): T[] =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

/* Session persistence: filters + sorts survive navigation and reload,
   but reset when the tab closes (sessionStorage is cleared by the
   browser). Anything malformed falls back to defaults per field. */

const STORAGE_KEY = "kprofile:scouting-table-v1";
const DEFAULT_SORTS: SortSpec[] = [{ key: "ovr", dir: -1 }];

const numOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

function sanitizeSorts(raw: unknown): SortSpec[] {
  if (!Array.isArray(raw)) return DEFAULT_SORTS;
  const out = raw
    .filter(
      (s): s is SortSpec =>
        !!s &&
        typeof s === "object" &&
        COLUMNS.some((c) => c.key === (s as SortSpec).key) &&
        ((s as SortSpec).dir === 1 || (s as SortSpec).dir === -1)
    )
    .map((s) => ({ key: s.key, dir: s.dir }));
  return out.length > 0 ? out : DEFAULT_SORTS;
}

function sanitizeFilters(raw: unknown): TableFilters {
  const r = (
    raw && typeof raw === "object" ? raw : {}
  ) as Partial<Record<string, unknown>>;
  const cat = (
    r.catMin && typeof r.catMin === "object" ? r.catMin : {}
  ) as Record<string, unknown>;
  return {
    genders: strList(r.genders).filter(
      (g): g is "Male" | "Female" => g === "Male" || g === "Female"
    ),
    generations: Array.isArray(r.generations)
      ? r.generations.filter((g): g is number => [1, 2, 3, 4, 5].includes(g))
      : [],
    roles: strList(r.roles),
    archetypes: strList(r.archetypes),
    groups: strList(r.groups),
    ovrMin: numOrNull(r.ovrMin),
    ovrMax: numOrNull(r.ovrMax),
    popMin: numOrNull(r.popMin),
    catMin: {
      vocal: numOrNull(cat.vocal),
      rap: numOrNull(cat.rap),
      dance: numOrNull(cat.dance),
      stage: numOrNull(cat.stage),
      visual: numOrNull(cat.visual),
    },
    attrFilters: Array.isArray(r.attrFilters)
      ? r.attrFilters
          .filter(
            (item): item is { key: string; min?: unknown } =>
              !!item &&
              typeof item === "object" &&
              typeof (item as { key?: unknown }).key === "string" &&
              ATTR_KEY_SET.has((item as { key: string }).key)
          )
          .map((item) => ({ key: item.key, min: numOrNull(item.min) }))
      : [],
    search: typeof r.search === "string" ? r.search : "",
  };
}

function loadPersisted(): { filters: TableFilters; sorts: SortSpec[] } | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { filters?: unknown; sorts?: unknown };
    return {
      filters: sanitizeFilters(parsed.filters),
      sorts: sanitizeSorts(parsed.sorts),
    };
  } catch {
    return null;
  }
}

export function ScoutingTable() {
  const { idols, config, popularityContext, ready, groups } = useStore();
  const [initial] = useState(loadPersisted);
  const [sorts, setSorts] = useState<SortSpec[]>(initial?.sorts ?? DEFAULT_SORTS);
  const [filters, setFilters] = useState<TableFilters>(initial?.filters ?? EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ filters, sorts }));
    } catch {
      // Storage unavailable (private mode, etc.) — table just won't persist.
    }
  }, [filters, sorts]);

  useEffect(() => {
    if (!filterOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [filterOpen]);

  useEffect(() => {
    if (!filterOpen || !window.matchMedia("(max-width: 1023px)").matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filterOpen]);

  const rows = useMemo<Row[]>(
    () =>
      idols.map((idol) => {
        const b = computeOvr(idol, config, popularityContext);
        return {
          idol,
          cats: b.cats,
          rawOvr: b.rawOvr,
          ovr: b.ovr,
          primaryRole: displayRolesForIdol(idol, b).primaryLabel,
          archetype: b.archetype.title,
          archetypeKey: b.archetype.key,
        };
      }),
    [idols, config, popularityContext]
  );

  const archetypeOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of rows) seen.set(r.archetypeKey, r.archetype);
    return [...seen.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [rows]);

  const visible = useMemo(() => {
    let out = rows;
    const sq = filters.search.trim().toLowerCase();
    if (sq)
      out = out.filter(
        (r) =>
          r.idol.stageName.toLowerCase().includes(sq) ||
          (r.idol.realName ?? "").toLowerCase().includes(sq) ||
          r.idol.group.toLowerCase().includes(sq)
      );
    if (filters.genders.length > 0) out = out.filter((r) => filters.genders.includes(r.idol.gender));
    if (filters.generations.length > 0)
      out = out.filter((r) => filters.generations.includes(r.idol.generation));
    if (filters.roles.length > 0)
      out = out.filter((r) => r.idol.roles.some((x) => filters.roles.includes(x)));
    if (filters.archetypes.length > 0)
      out = out.filter((r) => filters.archetypes.includes(r.archetypeKey));
    if (filters.groups.length > 0) out = out.filter((r) => filters.groups.includes(r.idol.group));
    if (filters.ovrMin !== null) out = out.filter((r) => r.ovr >= (filters.ovrMin as number));
    if (filters.ovrMax !== null) out = out.filter((r) => r.ovr <= (filters.ovrMax as number));
    if (filters.popMin !== null)
      out = out.filter((r) => r.idol.popularity >= (filters.popMin as number));
    (CATEGORIES_KEYS as readonly CategoryKey[]).forEach((k) => {
      const m = filters.catMin[k];
      if (m !== null) out = out.filter((r) => Math.round(r.cats[k]) >= m);
    });
    for (const rule of filters.attrFilters) {
      if (rule.min !== null) {
        const min = rule.min;
        out = out.filter((r) => (r.idol.attrs[rule.key] ?? 50) >= min);
      }
    }
    return [...out].sort((a, b) => {
      for (const s of sorts) {
        const va = valueOf(a, s.key);
        const vb = valueOf(b, s.key);
        if (va < vb) return -1 * s.dir;
        if (va > vb) return 1 * s.dir;
      }
      return 0;
    });
  }, [rows, filters, sorts]);

  const activeFilterCount =
    (filters.genders.length > 0 ? 1 : 0) +
    (filters.generations.length > 0 ? 1 : 0) +
    (filters.roles.length > 0 ? 1 : 0) +
    (filters.archetypes.length > 0 ? 1 : 0) +
    (filters.groups.length > 0 ? 1 : 0) +
    (filters.ovrMin !== null || filters.ovrMax !== null ? 1 : 0) +
    (filters.popMin !== null ? 1 : 0) +
    (Object.values(filters.catMin).some((v) => v !== null) ? 1 : 0) +
    (filters.attrFilters.some((r) => r.min !== null) ? 1 : 0);

  const toggleSort = (key: SortKey, additive: boolean) => {
    setSorts((prev) => {
      const numeric = COLUMNS.find((c) => c.key === key)?.numeric;
      const initial: 1 | -1 = numeric ? -1 : 1;
      const existing = prev.find((s) => s.key === key);
      if (!additive) {
        if (existing && prev[0]?.key === key)
          return [{ key, dir: (existing.dir * -1) as 1 | -1 }];
        return [{ key, dir: existing?.dir ?? initial }];
      }
      if (existing)
        return prev.map((s) => (s.key === key ? { ...s, dir: (s.dir * -1) as 1 | -1 } : s));
      return [...prev, { key, dir: initial }];
    });
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <p className="py-20 text-center font-display font-semibold">Loading scouting table…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Scouting table</h1>
          <p className="mt-1 text-[13px] text-mist">
            Click a column to sort.{" "}
            <span className="hidden sm:inline">Shift-click adds a secondary sort. </span>
            <span className="sm:hidden">Swipe sideways to see every column. </span>
            Click a row to open the full sheet.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          <p className="tnum text-[13px] text-mist sm:text-right">
            {visible.length} of {rows.length} idols shown
          </p>
          <div className="flex items-center gap-2 sm:gap-3">
            <SearchInput
              value={filters.search}
              onChange={(v) => setFilters((f) => ({ ...f, search: v }))}
              placeholder="Search name or group…"
              ariaLabel="Search table"
              dense
              className="min-w-0 flex-1 sm:w-64 sm:flex-none"
            />
            <div ref={filterRef} className="relative shrink-0">
          <button
            onClick={() => setFilterOpen((o) => !o)}
            aria-haspopup="dialog"
            aria-expanded={filterOpen}
            className={cn(
              "inline-flex h-[34px] items-center rounded-lg border px-3 text-[13px] font-medium sm:h-auto sm:py-1.5 sm:text-[14px]",
              activeFilterCount > 0
                ? "border-ink bg-ink text-white"
                : "border-line bg-paper text-mist hover:text-ink"
            )}
          >
            Filter{activeFilterCount > 0 && ` (${activeFilterCount})`}
          </button>
          {filterOpen && (
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setFilterOpen(false);
              }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 lg:static lg:inset-auto lg:block lg:bg-transparent lg:p-0"
            >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Table filters"
              className="thin-scroll max-h-[82vh] w-full max-w-md space-y-3.5 overflow-auto rounded-2xl border border-line bg-paper p-4 pb-5 shadow-xl lg:absolute lg:right-0 lg:top-full lg:z-50 lg:mt-1.5 lg:max-h-[78vh] lg:w-80 lg:space-y-4 lg:rounded-xl lg:shadow-lg [&_input]:text-base [&_input]:lg:text-[13px]"
            >
              <div className="flex items-center justify-between border-b border-line pb-2.5 lg:hidden">
                <h2 className="font-display text-[15px] font-bold text-ink">Filters</h2>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="Close filters"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-paper text-[14px] text-mist hover:text-ink"
                >
                  ✕
                </button>
              </div>
              <FilterSearchSelect
                id="group-filter-suggest"
                label="Groups"
                placeholder="Type to filter groups…"
                emptyNoun="groups"
                options={groups.map((g) => ({ value: g.name, label: g.name }))}
                selected={filters.groups}
                maxSuggestions={groups.length}
                onToggle={(name) => setFilters((f) => ({ ...f, groups: toggleIn(f.groups, name) }))}
              />
              <FilterSearchSelect
                id="archetype-filter-suggest"
                label="Archetype"
                placeholder="Type to filter archetypes…"
                emptyNoun="archetypes"
                options={archetypeOptions}
                selected={filters.archetypes}
                maxSuggestions={archetypeOptions.length}
                onToggle={(key) =>
                  setFilters((f) => ({ ...f, archetypes: toggleIn(f.archetypes, key) }))
                }
              />
              <FilterSearchSelect
                id="role-filter-suggest"
                label="Roles held"
                placeholder="Type to filter roles…"
                emptyNoun="roles"
                options={ROLE_OPTIONS}
                selected={filters.roles}
                maxSuggestions={ROLE_OPTIONS.length}
                onToggle={(roleId) =>
                  setFilters((f) => ({ ...f, roles: toggleIn(f.roles, roleId) }))
                }
              />
              <div className="flex items-center gap-2">
                <span className="w-24 shrink-0 text-[13px] font-medium">OVR</span>
                <input
                  type="number" min={40} max={99} placeholder="Min" aria-label="Minimum OVR"
                  value={filters.ovrMin ?? ""}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, ovrMin: e.target.value === "" ? null : Number(e.target.value) }))
                  }
                  className="w-full rounded-md border border-line bg-paper px-2 py-1 text-[13px]"
                />
                <input
                  type="number" min={40} max={99} placeholder="Max" aria-label="Maximum OVR"
                  value={filters.ovrMax ?? ""}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, ovrMax: e.target.value === "" ? null : Number(e.target.value) }))
                  }
                  className="w-full rounded-md border border-line bg-paper px-2 py-1 text-[13px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="w-24 shrink-0 text-[13px] font-medium">Popularity ≥</span>
                <input
                  type="number" min={0} max={100} placeholder="0" aria-label="Minimum popularity"
                  value={filters.popMin ?? ""}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, popMin: e.target.value === "" ? null : Number(e.target.value) }))
                  }
                  className="w-full rounded-md border border-line bg-paper px-2 py-1 text-[13px]"
                />
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-medium">Category min</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(filters.catMin) as CategoryKey[]).map((k) => (
                    <label key={k} className="flex items-center gap-1.5">
                      <span className="w-12 shrink-0 text-[12px] font-medium capitalize">{k} ≥</span>
                      <input
                        type="number" min={40} max={99} placeholder="—" aria-label={`Minimum ${k}`}
                        value={filters.catMin[k] ?? ""}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            catMin: { ...f.catMin, [k]: e.target.value === "" ? null : Number(e.target.value) },
                          }))
                        }
                        className="w-full min-w-0 rounded-md border border-line bg-paper px-2 py-1 text-[13px]"
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-sleeve/40 p-3">
                <p className="mb-2 text-[13px] font-medium">Specific attributes</p>
                {filters.attrFilters.length > 0 && (
                  <div className="mb-2 space-y-1.5">
                    {filters.attrFilters.map((rule, idx) => {
                      const attrLabel =
                        ATTR_OPTIONS.find((opt) => opt.key === rule.key)?.label ?? rule.key;
                      return (
                      <div
                        key={idx}
                        className="grid grid-cols-[minmax(0,1fr)_auto_64px_28px] items-center gap-1.5 lg:grid-cols-[minmax(0,1fr)_auto_56px_28px]"
                      >
                        <AttrSelect
                          ariaLabel={`Attribute filter ${idx + 1}`}
                          value={rule.key}
                          onChange={(key) =>
                            setFilters((f) => ({
                              ...f,
                              attrFilters: f.attrFilters.map((r, i) =>
                                i === idx ? { ...r, key } : r
                              ),
                            }))
                          }
                        />
                        <span className="text-[12px] font-semibold text-mist">≥</span>
                        <input
                          type="number"
                          min={50}
                          max={99}
                          placeholder="—"
                          aria-label={`Minimum value for ${attrLabel}`}
                          value={rule.min ?? ""}
                          onChange={(e) =>
                            setFilters((f) => ({
                              ...f,
                              attrFilters: f.attrFilters.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      min: e.target.value === "" ? null : Number(e.target.value),
                                    }
                                  : r
                              ),
                            }))
                          }
                          className="w-full min-w-0 rounded-md border border-line bg-paper px-2 py-1 text-[13px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFilters((f) => ({
                              ...f,
                              attrFilters: f.attrFilters.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label={`Remove ${attrLabel} filter`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-paper text-[12px] text-mist hover:text-punch"
                        >
                          ✕
                        </button>
                      </div>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => {
                      const used = new Set(f.attrFilters.map((r) => r.key));
                      const next =
                        ATTR_OPTIONS.find((a) => !used.has(a.key))?.key ?? ATTR_OPTIONS[0].key;
                      return {
                        ...f,
                        attrFilters: [...f.attrFilters, { key: next, min: null }],
                      };
                    })
                  }
                  className="w-full rounded-md border border-dashed border-line bg-paper px-2.5 py-1.5 text-[12px] font-semibold text-mist hover:border-ink/40 hover:text-ink"
                >
                  + Add attribute filter
                </button>
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-medium">Gender</p>
                <div className="flex gap-1.5">
                  {(["Male", "Female"] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => setFilters((f) => ({ ...f, genders: toggleIn(f.genders, g) }))}
                      className={cn(
                        "rounded-md px-3 py-1 text-[13px] font-medium",
                        filters.genders.includes(g)
                          ? "bg-ink text-white"
                          : "bg-sleeve text-mist hover:text-ink"
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-medium">Generation</p>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((g) => (
                    <button
                      key={g}
                      onClick={() => setFilters((f) => ({ ...f, generations: toggleIn(f.generations, g) }))}
                      className={cn(
                        "rounded-md px-3 py-1 text-[13px] font-medium",
                        filters.generations.includes(g)
                          ? "bg-ink text-white"
                          : "bg-sleeve text-mist hover:text-ink"
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="w-full rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium text-mist hover:text-punch"
              >
                Clear all
              </button>
            </div>
            </div>
          )}
        </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-paper">
        <table className="w-full min-w-[980px] border-collapse text-[12px] sm:min-w-[1120px] sm:text-[14px]">
          <thead>
            <tr className="border-b border-line">
              <th className="sticky left-0 z-10 w-[52px] bg-paper px-2 py-2 sm:py-2.5" aria-label="Portrait" />
              {COLUMNS.map((col) => {
                const idx = sorts.findIndex((s) => s.key === col.key);
                const active = idx >= 0;
                const stickyName = col.key === "name";
                const stickyOvr = col.key === "ovr";
                return (
                  <th
                    key={col.key}
                    className={cn(
                      "px-2 py-2 text-center sm:py-2.5",
                      stickyName &&
                        "sticky left-[52px] z-10 bg-paper shadow-[1px_0_0_var(--color-line)]",
                      stickyOvr &&
                        "sticky right-0 z-10 bg-paper shadow-[-1px_0_0_var(--color-line)] xl:shadow-none"
                    )}
                  >
                    <button
                      onClick={(e) => toggleSort(col.key, e.shiftKey)}
                      className={cn(
                        "inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold sm:text-[13px]",
                        active ? "text-punch" : "text-mist hover:text-ink"
                      )}
                    >
                      {col.label}
                      {active && (
                        <span className="tnum text-[11px]">
                          {sorts[idx].dir === 1 ? "▲" : "▼"}
                          {sorts.length > 1 && <sup>{idx + 1}</sup>}
                        </span>
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={row.idol.id}
                onClick={() => navigate(`/idol/${row.idol.id}`)}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/idol/${row.idol.id}`)}
                tabIndex={0}
                className="group cursor-pointer border-b border-line/70 last:border-0 hover:bg-sleeve/70"
              >
                <td className="sticky left-0 z-10 bg-paper px-2 py-1.5 group-hover:bg-sleeve sm:py-2">
                  <div className="h-9 w-9 overflow-hidden rounded-lg">
                    <Portrait idol={row.idol} className="h-full w-full" />
                  </div>
                </td>
                <td className="sticky left-[52px] z-10 bg-paper px-2 py-1.5 text-center font-semibold shadow-[1px_0_0_var(--color-line)] group-hover:bg-sleeve sm:py-2">{row.idol.stageName}</td>
                <td className="px-2 py-1.5 text-center text-mist sm:py-2">{row.idol.group}</td>
                <td className="px-2 py-1.5 text-center text-mist sm:py-2">{row.idol.gender}</td>
                <td className="tnum px-2 py-1.5 text-center text-mist sm:py-2">{row.idol.generation}</td>
                <td className="px-2 py-1.5 text-center sm:py-2">{row.primaryRole}</td>
                <td className="whitespace-nowrap px-2 py-1.5 text-center sm:py-2">{row.archetype}</td>
                {(["vocal", "rap", "dance", "stage", "visual"] as const).map((k) => (
                  <td key={k} className={cn("tnum px-2 py-1.5 text-center sm:py-2", statTone(row.cats[k]))}>
                    {Math.round(row.cats[k])}
                  </td>
                ))}
                <td className={cn("tnum px-2 py-1.5 text-center sm:py-2", statTone(row.idol.popularity))}>{row.idol.popularity}</td>
                <td className="sticky right-0 z-10 bg-paper px-2 py-1.5 text-center shadow-[-1px_0_0_var(--color-line)] group-hover:bg-sleeve sm:py-2 xl:shadow-none">
                  <OvrBadge ovr={row.ovr} size="sm" />
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={14} className="px-4 py-12 text-center text-mist">
                  No idols match these filters. Widen the filters or{" "}
                  <a href="#/add" className="font-semibold text-punch">add an idol</a>.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FilterSearchSelect({
  id,
  label,
  placeholder,
  emptyNoun,
  options,
  selected,
  onToggle,
  maxSuggestions = 8,
}: {
  id: string;
  label: string;
  placeholder: string;
  emptyNoun: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
  maxSuggestions?: number;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const labelByValue = new Map(options.map((o) => [o.value, o.label]));
  const query = q.trim().toLowerCase();
  const matches = (query
    ? options.filter((o) => o.label.toLowerCase().includes(query))
    : options
  )
    .filter((o) => !selected.includes(o.value))
    .slice(0, maxSuggestions);
  const hi = matches.length > 0 ? highlight % matches.length : 0;

  const pick = (value: string) => {
    onToggle(value);
    setQ("");
    setHighlight(0);
    setOpen(true);
  };

  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">{label}</p>
      {selected.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {selected.map((value) => {
            const text = labelByValue.get(value) ?? value;
            return (
              <button
                key={value}
                onClick={() => onToggle(value)}
                aria-label={`Remove ${text} filter`}
                className="rounded-md bg-ink px-2 py-0.5 text-[12px] font-medium text-white"
              >
                {text} ✕
              </button>
            );
          })}
        </div>
      )}
      <div className="relative">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setHighlight(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && matches.length > 0) {
              e.preventDefault();
              setHighlight((h) => (h + 1) % matches.length);
            } else if (e.key === "ArrowUp" && matches.length > 0) {
              e.preventDefault();
              setHighlight((h) => (h - 1 + matches.length) % matches.length);
            } else if (e.key === "Enter" && open && matches.length > 0) {
              e.preventDefault();
              pick(matches[hi].value);
            } else if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          aria-label={`Type to filter ${emptyNoun}`}
          role="combobox"
          aria-expanded={open}
          aria-controls={id}
          autoComplete="off"
          className="w-full rounded-md border border-line bg-paper px-2 py-1 text-[13px] placeholder:text-mist/60"
        />
        {open && (matches.length > 0 || query) && (
          <ul
            id={id}
            role="listbox"
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-44 overflow-auto rounded-lg border border-line bg-paper py-1 shadow-lg"
          >
            {matches.map((opt, i) => (
              <li
                key={opt.value}
                role="option"
                aria-selected={i === hi}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(opt.value);
                }}
                onMouseEnter={() => setHighlight(i)}
                className={
                  i === hi
                    ? "cursor-pointer bg-sleeve px-3 py-1.5 text-[13px] font-medium"
                    : "cursor-pointer px-3 py-1.5 text-[13px] text-mist"
                }
              >
                {opt.label}
              </li>
            ))}
            {matches.length === 0 && (
              <li className="px-3 py-2 text-[13px] text-mist">
                No {emptyNoun} match “{q.trim()}”.
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

function AttrSelect({
  ariaLabel,
  value,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  onChange: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(() =>
    Math.max(0, ATTR_OPTIONS.findIndex((o) => o.key === value))
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const selectedLabel = ATTR_OPTIONS.find((o) => o.key === value)?.label ?? value;

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const toggle = () => {
    if (!open) setHighlight(Math.max(0, ATTR_OPTIONS.findIndex((o) => o.key === value)));
    setOpen((o) => !o);
  };

  const pick = (key: string) => {
    onChange(key);
    setOpen(false);
    btnRef.current?.focus();
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) {
              setHighlight(Math.max(0, ATTR_OPTIONS.findIndex((o) => o.key === value)));
              setOpen(true);
            } else {
              setHighlight((h) => (h + 1) % ATTR_OPTIONS.length);
            }
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) {
              setHighlight(Math.max(0, ATTR_OPTIONS.findIndex((o) => o.key === value)));
              setOpen(true);
            } else {
              setHighlight((h) => (h - 1 + ATTR_OPTIONS.length) % ATTR_OPTIONS.length);
            }
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            pick(ATTR_OPTIONS[highlight].key);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
            setOpen(false);
          }
        }}
        className={cn(
          "flex w-full min-w-0 items-center justify-between gap-1.5 rounded-md border bg-paper px-2 py-1 text-left text-[13px] text-ink",
          open ? "border-punch" : "border-line hover:border-ink/30"
        )}
      >
        <span className="truncate">{selectedLabel}</span>
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className={cn("h-3.5 w-3.5 shrink-0 text-mist transition-transform", open && "rotate-180")}
        >
          <path
            d="M4 6l4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute inset-x-0 bottom-full z-20 mb-1 max-h-56 overflow-auto rounded-lg border border-line bg-paper py-1 shadow-lg"
        >
          {CATEGORIES.map((cat, catIdx) => (
            <div key={cat.key} role="group" aria-label={cat.label}>
              <p
                className={cn(
                  "px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-mist",
                  catIdx === 0 ? "pt-1" : "pt-2.5"
                )}
              >
                {cat.label}
              </p>
              {cat.subs.map((sub) => {
                const flatIdx = ATTR_OPTIONS.findIndex((o) => o.key === sub.key);
                const isSelected = sub.key === value;
                const isHi = flatIdx === highlight;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(sub.key);
                    }}
                    onMouseEnter={() => setHighlight(flatIdx)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[13px]",
                      isHi ? "bg-sleeve" : "",
                      isSelected ? "font-semibold text-punch" : isHi ? "text-ink" : "text-mist"
                    )}
                  >
                    <span className="truncate">{sub.label}</span>
                    {isSelected && <span className="shrink-0 text-[11px]">✓</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
