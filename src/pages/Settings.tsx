import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { CATEGORIES, DOMAIN_ROLE_GATES, type CategoryKey } from "../engine/ovr";
import { Panel } from "../components/ui";
import { cn } from "../utils/cn";

export function Settings() {
  const {
    config, setConfig, resetConfig, popularityContext,
    fieldDefs, addFieldDef, deleteFieldDef, isAdmin,
  } = useStore();
  const [activeCat, setActiveCat] = useState<CategoryKey>("vocal");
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

  const selectedCat = CATEGORIES.find((c) => c.key === activeCat) ?? CATEGORIES[0];
  const selectedShares = sharesOf(subGroup(selectedCat.key));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Rating settings</h1>
          <p className="mt-1 text-[14px] text-mist">
            Adjust category weights, popularity impact, and group scoring across the catalog.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saving && <span className="text-[12px] font-medium text-mist">Saving…</span>}
          {!isAdmin ? (
            <a
              href="#/login"
              className="rounded-lg bg-ink px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-ink/90"
            >
              Sign in as admin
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
              className="rounded-lg border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-mist hover:text-punch"
            >
              Reset defaults
            </button>
          )}
        </div>
      </div>

      {saveError && (
        <p role="alert" className="mb-6 rounded-xl bg-punch-soft px-4 py-2.5 text-[13px] font-medium text-punch">
          {saveError}
        </p>
      )}

      <div className="divide-y divide-line border-t border-line">
        {/* Section 1: Category weights (single focused tabbed panel) */}
        <section className="grid gap-6 py-8 lg:grid-cols-[280px_1fr] lg:gap-12">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">Category weights</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-mist">
              Each category totals 100% and blends 80% weighted average with 20% of the idol&apos;s strongest sub-attribute.
            </p>
          </div>
          <Panel>
            <div className="flex flex-wrap gap-1.5 border-b border-line pb-4">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCat(cat.key)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                    activeCat === cat.key
                      ? "bg-ink text-white"
                      : "bg-sleeve text-mist hover:text-ink"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-4">
              {selectedCat.subs.map((sub) => {
                const w = selectedShares[sub.key] ?? 0;
                return (
                  <div key={sub.key} className="grid grid-cols-[140px_1fr_44px] items-center gap-4">
                    <label htmlFor={`w-${sub.key}`} className="truncate text-[13px] font-medium text-ink">
                      {sub.label}
                    </label>
                    <input
                      id={`w-${sub.key}`}
                      type="range"
                      min={0}
                      max={100}
                      value={w}
                      disabled={!isAdmin}
                      onChange={(e) => setShare(subGroup(selectedCat.key), sub.key, Number(e.target.value))}
                      className="w-full disabled:opacity-40"
                    />
                    <span className="tnum text-right text-[13px] font-semibold text-ink">
                      {w}%
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </section>

        {/* Section 2: Popularity & group pull */}
        <section className="grid gap-6 py-8 lg:grid-cols-[280px_1fr] lg:gap-12">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">Popularity &amp; group pull</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-mist">
              Set how much popularity nudges individual OVR and how members weight group Stage &amp; Visual scores.
            </p>
          </div>
          <Panel className="divide-y divide-line">
            {/* Popularity drift */}
            <div className="pb-6">
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor="drift" className="text-[14px] font-semibold text-ink">
                  Popularity adjustment
                </label>
                <span className="tnum text-[13px] font-semibold text-punch">
                  {driftDraft.driftMax <= 0 ? "Off" : `±${driftDraft.driftMax.toFixed(1)} pts`}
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
                className="mt-2.5 w-full disabled:opacity-40"
              />

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[13px] text-mist">Neutral point</span>
                <div className="inline-flex rounded-lg border border-line bg-sleeve p-0.5">
                  <button
                    type="button"
                    disabled={!isAdmin || driftDraft.driftMax <= 0}
                    onClick={() => updateDrift({ driftNeutral: driftDraft.driftNeutral ?? 85 })}
                    className={cn(
                      "rounded-md px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-40",
                      driftDraft.driftNeutral !== null
                        ? "bg-paper text-ink shadow-xs"
                        : "text-mist hover:text-ink"
                    )}
                  >
                    Fixed ({driftDraft.driftNeutral ?? 85})
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin || driftDraft.driftMax <= 0}
                    onClick={() => updateDrift({ driftNeutral: null })}
                    className={cn(
                      "rounded-md px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-40",
                      driftDraft.driftNeutral === null
                        ? "bg-paper text-ink shadow-xs"
                        : "text-mist hover:text-ink"
                    )}
                  >
                    Catalog median ({popularityContext.median.toFixed(1)})
                  </button>
                </div>
              </div>

              {driftDraft.driftNeutral !== null && (
                <div className="mt-3 grid grid-cols-[140px_1fr_44px] items-center gap-4">
                  <label htmlFor="driftNeutral" className="text-[13px] text-mist">
                    Fixed anchor
                  </label>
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
                    className="w-full disabled:opacity-40"
                  />
                  <span className="tnum text-right text-[13px] font-semibold text-ink">
                    {driftDraft.driftNeutral}
                  </span>
                </div>
              )}
            </div>

            {/* Group Stage & Visual weighting */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
              <div>
                <p className="text-[14px] font-semibold text-ink">Group Stage &amp; Visual weighting</p>
                <p className="mt-0.5 text-[12px] text-mist">
                  Vocal, Rap, and Dance always weigh every member equally.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-line bg-sleeve p-0.5">
                {(
                  [
                    { id: "popularity", label: "By popularity" },
                    { id: "equal", label: "Equal pull" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => {
                      if (!guard()) return;
                      void setConfig({ ...config, groupWeightMode: opt.id }).then(
                        (msg) => msg && setSaveError(msg)
                      );
                    }}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors disabled:opacity-40",
                      config.groupWeightMode === opt.id
                        ? "bg-paper text-ink shadow-xs"
                        : "text-mist hover:text-ink"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </Panel>
        </section>

        {/* Section 3: Custom profile fields */}
        <section className="grid gap-6 py-8 lg:grid-cols-[280px_1fr] lg:gap-12">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">Custom profile fields</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-mist">
              Extra fields added here appear on every idol&apos;s Profile panel and edit sheet.
            </p>
          </div>
          <Panel>
            {fieldDefs.length === 0 ? (
              <p className="text-[13px] text-mist">No custom fields yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {fieldDefs.map((f) => (
                  <li key={f.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-[14px]">
                    <span className="font-medium text-ink">{f.label}</span>
                    {isAdmin && (
                      <button
                        onClick={() => void deleteFieldDef(f.id).then((m) => m && setSaveError(m))}
                        className="text-[12px] font-medium text-mist hover:text-punch"
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {isAdmin && (
              <div className="mt-4 flex gap-2 border-t border-line pt-4">
                <input
                  value={newField}
                  onChange={(e) => setNewField(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void handleAddField()}
                  placeholder="e.g. MBTI, Height, Nationality…"
                  aria-label="New custom field label"
                  className="flex-1 rounded-lg border border-line bg-paper px-3 py-2 text-[13px] placeholder:text-mist/60 focus:border-ink/40"
                />
                <button
                  onClick={() => void handleAddField()}
                  className="rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:bg-ink/90"
                >
                  Add field
                </button>
              </div>
            )}
          </Panel>
        </section>

        {/* Section 4: Quiet read-only formula reference */}
        <section className="grid gap-6 py-8 lg:grid-cols-[280px_1fr] lg:gap-12">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">How OVR works</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-mist">
              Read-only reference for the overall formula and Main / Lead role thresholds.
            </p>
          </div>
          <Panel>
            <div className="grid gap-8 sm:grid-cols-2">
              <div>
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-mist">
                  Overall rating weights
                </p>
                <dl className="space-y-2 text-[13px]">
                  <div className="flex justify-between gap-4">
                    <dt className="text-mist">Top skill (strongest of 5)</dt>
                    <dd className="tnum font-semibold text-ink">35%</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mist">Best core skill (Vocal / Rap / Dance)</dt>
                    <dd className="tnum font-semibold text-ink">30%</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mist">Stage &amp; Visual</dt>
                    <dd className="tnum font-semibold text-ink">20%</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mist">Live reliability (Stability &amp; Precision)</dt>
                    <dd className="tnum font-semibold text-ink">15%</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-t border-line pt-2">
                    <dt className="text-mist">Multi-role bonus (extra skills &gt;87)</dt>
                    <dd className="tnum font-semibold text-ink">+0 to +2.5</dd>
                  </div>
                </dl>
              </div>
              <div>
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-mist">
                  Role thresholds (Main / Lead)
                </p>
                <dl className="space-y-2 text-[13px]">
                  {(["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]).map((d) => (
                    <div key={d} className="flex justify-between gap-4">
                      <dt className="capitalize text-mist">{d}</dt>
                      <dd className="tnum font-semibold text-ink">
                        {DOMAIN_ROLE_GATES[d].main} / {DOMAIN_ROLE_GATES[d].lead}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </Panel>
        </section>
      </div>
    </div>
  );
}
