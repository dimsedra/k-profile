import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { CATEGORIES, DOMAIN_ROLE_GATES, type CategoryKey } from "../engine/ovr";
import { Panel } from "../components/ui";
import { cn } from "../utils/cn";

const SUB_BAR_TONES = ["bg-punch", "bg-holo", "bg-ink", "bg-ink/35"] as const;

export function Settings() {
  const {
    config, setConfig, resetConfig, popularityContext,
    fieldDefs, addFieldDef, deleteFieldDef, isAdmin,
  } = useStore();
  const [saveError, setSaveError] = useState("");
  const [newField, setNewField] = useState("");
  const [saving, setSaving] = useState(false);

  const guard = () => {
    if (!isAdmin) {
      setSaveError("Sign in as admin to change settings.");
      return false;
    }
    setSaveError("");
    return true;
  };

  type Shares = Record<string, number>;
  const subGroup = (cat: CategoryKey) => `sub:${cat}`;

  const normalizeShares = (vals: Record<string, number>): Shares => {
    const keys = Object.keys(vals);
    if (keys.length === 0) return {};
    const total = keys.reduce((s, k) => s + (vals[k] ?? 0), 0);
    if (total <= 0) {
      const each = Math.floor(100 / keys.length);
      const out: Shares = {};
      let rest = 100;
      keys.forEach((k, i) => {
        out[k] = i === keys.length - 1 ? rest : each;
        rest -= out[k];
      });
      return out;
    }
    const raws = keys.map((k) => ((vals[k] ?? 0) / total) * 100);
    const floors = raws.map(Math.floor);
    let assigned = floors.reduce((s, f) => s + f, 0);
    const order = raws
      .map((r, i) => ({ i, frac: r - floors[i] }))
      .sort((a, b) => b.frac - a.frac);
    let k = 0;
    while (assigned < 100) {
      floors[order[k % order.length].i] += 1;
      assigned += 1;
      k += 1;
    }
    return Object.fromEntries(keys.map((key, i) => [key, floors[i]]));
  };

  const buildLocal = (cfg: typeof config): Record<string, Shares> => {
    const out: Record<string, Shares> = {};
    for (const cat of CATEGORIES)
      out[subGroup(cat.key)] = normalizeShares(cfg.subWeights[cat.key] ?? {});
    return out;
  };

  const [local, setLocal] = useState<Record<string, Shares> | null>(null);
  const dirtyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localRef = useRef<Record<string, Shares> | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const [driftDraft, setDriftDraft] = useState({
    driftMax: config.driftMax,
    driftNeutral: config.driftNeutral,
  });
  const driftDirtyRef = useRef(false);
  const driftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const driftDraftRef = useRef(driftDraft);
  driftDraftRef.current = driftDraft;

  useEffect(() => {
    localRef.current = local;
  }, [local]);

  useEffect(() => {
    if (!dirtyRef.current) setLocal(buildLocal(config));
    if (!driftDirtyRef.current) {
      setDriftDraft({
        driftMax: config.driftMax,
        driftNeutral: config.driftNeutral,
      });
    }
  }, [config]);

  const persistDrift = (next: { driftMax: number; driftNeutral: number | null }): Promise<void> => {
    const base = configRef.current;
    return setConfig({
      ...base,
      driftMax: next.driftMax,
      driftNeutral: next.driftNeutral,
    }).then((msg) => {
      if (msg) {
        setSaveError(msg);
        driftDirtyRef.current = false;
        setDriftDraft({
          driftMax: configRef.current.driftMax,
          driftNeutral: configRef.current.driftNeutral,
        });
      }
    });
  };

  const updateDrift = (patch: Partial<{ driftMax: number; driftNeutral: number | null }>) => {
    if (!guard()) return;
    const next = { ...driftDraftRef.current, ...patch };
    driftDraftRef.current = next;
    setDriftDraft(next);
    driftDirtyRef.current = true;
    setSaving(true);
    if (driftTimerRef.current) clearTimeout(driftTimerRef.current);
    driftTimerRef.current = setTimeout(() => {
      driftTimerRef.current = null;
      driftDirtyRef.current = false;
      void persistDrift(driftDraftRef.current).then(() => setSaving(false));
    }, 600);
  };

  const canonicalKeys = (group: string): string[] | null => {
    const cat = CATEGORIES.find((c) => subGroup(c.key) === group);
    return cat ? cat.subs.map((s) => s.key) : null;
  };

  const groupKeysOk = (group: string, g: Shares): boolean => {
    const canon = canonicalKeys(group);
    return (
      !!canon &&
      Object.keys(g).length === canon.length &&
      canon.every((k) => typeof g[k] === "number")
    );
  };

  const persistShares = (next: Record<string, Shares>): Promise<void> => {
    const base = configRef.current;
    const subWeights = { ...base.subWeights };
    for (const cat of CATEGORIES) {
      const g = next[subGroup(cat.key)];
      if (g && groupKeysOk(subGroup(cat.key), g)) subWeights[cat.key] = { ...g };
    }
    return setConfig({ ...base, subWeights }).then((msg) => {
      if (msg) {
        setSaveError(msg);
        dirtyRef.current = false;
        setLocal(buildLocal(configRef.current));
      }
    });
  };

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (dirtyRef.current && localRef.current) {
        dirtyRef.current = false;
        void persistShares(localRef.current).then(() => setSaving(false));
      }
      if (driftTimerRef.current) clearTimeout(driftTimerRef.current);
      if (driftDirtyRef.current) {
        driftDirtyRef.current = false;
        void persistDrift(driftDraftRef.current).then(() => setSaving(false));
      }
    },
    []
  );

  const setShare = (group: string, key: string, v: number) => {
    if (!guard()) return;
    v = Math.max(0, Math.min(100, Math.round(v)));
    setLocal((prev) => {
      const base = prev ?? buildLocal(configRef.current);
      let cur = base[group] ?? {};
      let keys = Object.keys(cur);
      if (!keys.includes(key)) {
        const canon = canonicalKeys(group);
        if (!canon || canon.length < 2 || !canon.includes(key)) return base;
        cur = normalizeShares(Object.fromEntries(canon.map((k) => [k, 1])));
        keys = canon;
      }
      const others = keys.filter((k) => k !== key);
      const rem = 100 - v;
      const otherSum = others.reduce((s, k) => s + (cur[k] ?? 0), 0);
      const next: Shares = { [key]: v };
      if (otherSum <= 0) {
        const each = Math.floor(rem / others.length);
        let left = rem;
        others.forEach((k, i) => {
          next[k] = i === others.length - 1 ? left : each;
          left -= next[k];
        });
      } else {
        const raws = others.map((k) => ((cur[k] ?? 0) / otherSum) * rem);
        const floors = raws.map(Math.floor);
        let assigned = floors.reduce((s, f) => s + f, 0);
        const order = raws
          .map((r, i) => ({ i, frac: r - floors[i] }))
          .sort((a, b) => b.frac - a.frac);
        let idx = 0;
        while (assigned < rem) {
          floors[order[idx % order.length].i] += 1;
          assigned += 1;
          idx += 1;
        }
        others.forEach((k, i) => (next[k] = floors[i]));
      }
      const updated = { ...base, [group]: next };
      localRef.current = updated;
      dirtyRef.current = true;
      setSaving(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        dirtyRef.current = false;
        void persistShares(updated).then(() => setSaving(false));
      }, 600);
      return updated;
    });
  };

  const sharesOf = (group: string): Shares =>
    local?.[group] ?? buildLocal(config)[group] ?? {};

  const handleAddField = async () => {
    if (!guard()) return;
    const msg = await addFieldDef(newField);
    if (msg) setSaveError(msg);
    else setNewField("");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Rating settings
          </h1>
          <p className="mt-1.5 text-[14px] text-mist">
            Tune category weights, popularity impact, and group scoring across the catalog.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {saving && (
            <span className="rounded-full bg-holo-soft px-3 py-1 text-[12px] font-semibold text-holo">
              Saving…
            </span>
          )}
          {!isAdmin ? (
            <a
              href="#/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-ink/90"
            >
              Sign in as admin →
            </a>
          ) : (
            <button
              onClick={() => {
                if (timerRef.current) clearTimeout(timerRef.current);
                if (driftTimerRef.current) clearTimeout(driftTimerRef.current);
                dirtyRef.current = false;
                driftDirtyRef.current = false;
                setSaving(false);
                void resetConfig().then((msg) => msg && setSaveError(msg));
              }}
              className="rounded-xl border border-line bg-paper px-3.5 py-2 text-[13px] font-semibold text-mist transition-colors hover:border-punch/40 hover:text-punch"
            >
              Reset defaults
            </button>
          )}
        </div>
      </div>

      {saveError && (
        <p role="alert" className="mt-4 rounded-xl bg-punch-soft px-4 py-2.5 text-[13px] font-medium text-punch">
          {saveError}
        </p>
      )}

      {/* Top 12-column control deck: OVR formula visual + Popularity & Group tuning */}
      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        {/* Left: Visual OVR breakdown & role thresholds */}
        <Panel
          className="flex flex-col justify-between lg:col-span-7"
          title="How OVR is calculated"
          aside={
            <span className="rounded-full bg-sleeve px-2.5 py-0.5 text-[11px] font-semibold text-mist">
              Zero-offset model
            </span>
          }
        >
          <div>
            {/* Proportional stacked bar */}
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-sleeve">
              <div className="bg-punch" style={{ width: "35%" }} title="Top skill 35%" />
              <div className="bg-holo" style={{ width: "30%" }} title="Best core skill 30%" />
              <div className="bg-ink" style={{ width: "20%" }} title="Stage & Visual 20%" />
              <div className="bg-ink/35" style={{ width: "15%" }} title="Live reliability 15%" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { pct: "35%", label: "Top skill", sub: "Strongest of 5", dot: "bg-punch" },
                { pct: "30%", label: "Core skill", sub: "Vocal / Rap / Dance", dot: "bg-holo" },
                { pct: "20%", label: "Stage & Visual", sub: "55% Stg · 45% Vis", dot: "bg-ink" },
                { pct: "15%", label: "Live reliability", sub: "Stability & Precision", dot: "bg-ink/35" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-line bg-sleeve/40 p-3">
                  <div className="flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", item.dot)} />
                    <span className="font-display tnum text-lg font-bold text-ink">{item.pct}</span>
                  </div>
                  <p className="mt-1 text-[12px] font-semibold text-ink">{item.label}</p>
                  <p className="text-[11px] text-mist">{item.sub}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-holo/20 bg-holo-soft/45 px-3.5 py-2.5 text-[12px]">
              <span className="font-semibold text-ink">Multi-role bonus</span>
              <span className="text-mist">
                Extra skills above <strong className="tnum text-ink">87</strong> add up to{" "}
                <strong className="tnum text-holo">+2.5 pts</strong> (never penalizes low skills)
              </span>
            </div>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-mist">
              Role score thresholds (Main / Lead)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]).map((d) => (
                <div
                  key={d}
                  className="rounded-lg border border-line bg-paper px-2.5 py-2 text-center"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-mist">
                    {d}
                  </p>
                  <p className="mt-0.5 tnum text-[13px] font-bold text-ink">
                    <span className="text-punch">{DOMAIN_ROLE_GATES[d].main}</span>
                    <span className="mx-1 text-line">/</span>
                    <span className="text-holo">{DOMAIN_ROLE_GATES[d].lead}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        {/* Right: Popularity adjustment + Group Stage/Visual weighting */}
        <Panel
          className="flex flex-col justify-between lg:col-span-5"
          title="Popularity & group pull"
          aside={
            <span className="tnum rounded-full bg-punch-soft px-2.5 py-0.5 text-[11px] font-bold text-punch">
              {driftDraft.driftMax <= 0 ? "Pure skill" : `±${driftDraft.driftMax.toFixed(1)} pts`}
            </span>
          }
        >
          <div>
            <div className="flex items-baseline justify-between text-[13px]">
              <label htmlFor="drift" className="font-semibold text-ink">Popularity adjustment</label>
              <span className="tnum text-[12px] text-mist">
                {driftDraft.driftMax <= 0
                  ? "Disabled"
                  : driftDraft.driftNeutral === null
                    ? `Median (${popularityContext.median.toFixed(1)})`
                    : `Neutral at ${driftDraft.driftNeutral}`}
              </span>
            </div>
            <input
              id="drift"
              type="range"
              min={0}
              max={4}
              step={0.5}
              value={driftDraft.driftMax}
              disabled={!isAdmin}
              onChange={(e) => updateDrift({ driftMax: Number(e.target.value) })}
              className="mt-2 w-full disabled:opacity-40"
            />
            <div className="mt-1 flex justify-between text-[11px] text-mist tnum">
              <span>0 (Off)</span>
              <span>±1.5</span>
              <span>±4.0</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isAdmin || driftDraft.driftMax <= 0}
                onClick={() => updateDrift({ driftNeutral: driftDraft.driftNeutral ?? 85 })}
                className={cn(
                  "rounded-xl border px-3 py-2 text-left text-[12px] transition-colors disabled:opacity-40",
                  driftDraft.driftNeutral !== null
                    ? "border-punch bg-punch-soft/45 font-semibold text-ink"
                    : "border-line bg-paper text-mist hover:border-ink/30"
                )}
              >
                <span className="block">Fixed anchor</span>
                <span className="text-[11px] font-normal text-mist">Stable as catalog grows</span>
              </button>
              <button
                type="button"
                disabled={!isAdmin || driftDraft.driftMax <= 0}
                onClick={() => updateDrift({ driftNeutral: null })}
                className={cn(
                  "rounded-xl border px-3 py-2 text-left text-[12px] transition-colors disabled:opacity-40",
                  driftDraft.driftNeutral === null
                    ? "border-punch bg-punch-soft/45 font-semibold text-ink"
                    : "border-line bg-paper text-mist hover:border-ink/30"
                )}
              >
                <span className="block">Catalog median</span>
                <span className="text-[11px] font-normal text-mist">
                  Live ({popularityContext.median.toFixed(1)} pts)
                </span>
              </button>
            </div>

            {driftDraft.driftNeutral !== null && (
              <div className="mt-3 rounded-xl bg-sleeve/60 px-3 py-2.5">
                <div className="flex items-baseline justify-between text-[12px]">
                  <label htmlFor="driftNeutral" className="text-mist">Neutral point</label>
                  <span className="tnum font-bold text-ink">{driftDraft.driftNeutral} pts</span>
                </div>
                <input
                  id="driftNeutral"
                  type="range"
                  min={50}
                  max={95}
                  step={1}
                  aria-label="Fixed neutral popularity"
                  value={driftDraft.driftNeutral}
                  disabled={!isAdmin || driftDraft.driftMax <= 0}
                  onChange={(e) => updateDrift({ driftNeutral: Number(e.target.value) })}
                  className="mt-1.5 w-full disabled:opacity-40"
                />
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[13px] font-semibold text-ink">Group Stage &amp; Visual pull</p>
            <p className="mt-0.5 text-[12px] text-mist">
              Vocal, Rap, and Dance always weigh members equally.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "popularity", label: "By popularity", desc: "Bigger spotlight pull" },
                  { id: "equal", label: "Equal pull", desc: "Same share per member" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  disabled={!isAdmin}
                  onClick={() => {
                    if (!guard()) return;
                    void setConfig({ ...config, groupWeightMode: opt.id }).then(
                      (msg) => msg && setSaveError(msg)
                    );
                  }}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-50",
                    config.groupWeightMode === opt.id
                      ? "border-punch bg-punch-soft/45"
                      : "border-line bg-paper hover:border-ink/30"
                  )}
                >
                  <span className="block text-[13px] font-semibold text-ink">{opt.label}</span>
                  <span className="block text-[11px] text-mist">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Category weights — 5-channel console row on desktop (zero orphan cards) */}
      <div className="mt-10 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">Category weights</h2>
          <p className="mt-0.5 text-[13px] text-mist">
            Each category totals 100% and blends 80% weighted average with 20% of the idol&apos;s highest sub-attribute.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CATEGORIES.map((cat) => {
          const shares = sharesOf(subGroup(cat.key));
          return (
            <Panel key={cat.key} className="flex flex-col p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-[14px] font-bold text-ink">{cat.label}</h3>
                <span className="tnum text-[11px] font-semibold text-mist">100%</span>
              </div>

              {/* Live 4-segment proportional mix bar */}
              <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-sleeve">
                {cat.subs.map((sub, i) => (
                  <div
                    key={sub.key}
                    className={SUB_BAR_TONES[i % SUB_BAR_TONES.length]}
                    style={{ width: `${shares[sub.key] ?? 0}%` }}
                  />
                ))}
              </div>

              <div className="mt-4 space-y-3">
                {cat.subs.map((sub, i) => {
                  const w = shares[sub.key] ?? 0;
                  return (
                    <div key={sub.key}>
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <label
                          htmlFor={`w-${sub.key}`}
                          className="flex min-w-0 items-center gap-1.5 truncate text-mist"
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              SUB_BAR_TONES[i % SUB_BAR_TONES.length]
                            )}
                          />
                          <span className="truncate">{sub.label}</span>
                        </label>
                        <span className="tnum shrink-0 font-bold text-ink">{w}%</span>
                      </div>
                      <input
                        id={`w-${sub.key}`}
                        type="range"
                        min={0}
                        max={100}
                        value={w}
                        disabled={!isAdmin}
                        onChange={(e) => setShare(subGroup(cat.key), sub.key, Number(e.target.value))}
                        className="mt-1 w-full disabled:opacity-40"
                      />
                    </div>
                  );
                })}
              </div>
            </Panel>
          );
        })}
      </div>

      {/* Custom profile fields — compact full-width bar */}
      <Panel
        className="mt-8"
        title="Custom profile fields"
        aside={
          <span className="tnum text-[12px] text-mist">
            {fieldDefs.length} {fieldDefs.length === 1 ? "field" : "fields"}
          </span>
        }
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {fieldDefs.length === 0 ? (
              <p className="text-[13px] text-mist">
                No custom fields yet. Fields added here appear on every idol&apos;s Profile panel.
              </p>
            ) : (
              fieldDefs.map((f) => (
                <span
                  key={f.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-sleeve/60 px-3 py-1.5 text-[13px] font-medium text-ink"
                >
                  {f.label}
                  {isAdmin && (
                    <button
                      onClick={() => void deleteFieldDef(f.id).then((m) => m && setSaveError(m))}
                      aria-label={`Remove ${f.label}`}
                      className="text-mist hover:text-punch"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))
            )}
          </div>
          {isAdmin && (
            <div className="flex shrink-0 gap-2 md:w-80">
              <input
                value={newField}
                onChange={(e) => setNewField(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void handleAddField()}
                placeholder="e.g. MBTI, Height, Nationality…"
                aria-label="New custom field label"
                className="flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-[13px] placeholder:text-mist/60 focus:border-ink/40"
              />
              <button
                onClick={() => void handleAddField()}
                className="rounded-xl bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:bg-ink/90"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
