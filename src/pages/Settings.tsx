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
      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* Left pane — reference & catalog controls (mirrors IdolDetail's 320px sidebar) */}
        <div className="min-w-0 space-y-4 lg:order-1 order-2">
          <Panel title="How OVR works">
            <dl className="space-y-2.5 text-[14px]">
              <div className="flex justify-between gap-4">
                <dt className="text-mist">Top skill</dt>
                <dd className="tnum font-medium">35%</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-mist">Best core skill</dt>
                <dd className="tnum font-medium">30%</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-mist">Stage &amp; Visual</dt>
                <dd className="tnum font-medium">20%</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-mist">Live reliability</dt>
                <dd className="tnum font-medium">15%</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-2.5">
                <dt className="text-mist">Multi-role bonus</dt>
                <dd className="tnum font-medium">+0 to +2.5</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Role thresholds">
            <dl className="space-y-2.5 text-[14px]">
              {(["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]).map((d) => (
                <div key={d} className="flex justify-between gap-4">
                  <dt className="capitalize text-mist">{d}</dt>
                  <dd className="tnum font-medium">
                    Main {DOMAIN_ROLE_GATES[d].main} · Lead {DOMAIN_ROLE_GATES[d].lead}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel title="Group Stage & Visual pull">
            <p className="text-[13px] leading-relaxed text-mist">
              Vocal, Rap, and Dance always weigh every member equally.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "popularity", label: "Popularity" },
                  { id: "equal", label: "Equal" },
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
                    "rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors disabled:opacity-40",
                    config.groupWeightMode === opt.id
                      ? "border-punch bg-punch-soft/45 text-ink"
                      : "border-line bg-paper text-mist hover:text-ink"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Custom profile fields">
            {fieldDefs.length === 0 ? (
              <p className="text-[13px] text-mist">No custom fields yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {fieldDefs.map((f) => (
                  <li key={f.id} className="flex items-center justify-between py-2 first:pt-0 last:pb-0 text-[14px]">
                    <span className="font-medium">{f.label}</span>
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
              <div className="mt-3 flex gap-2 border-t border-line pt-3">
                <input
                  value={newField}
                  onChange={(e) => setNewField(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void handleAddField()}
                  placeholder="MBTI, Height…"
                  aria-label="New custom field label"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[13px] placeholder:text-mist/60 focus:border-ink/40"
                />
                <button
                  onClick={() => void handleAddField()}
                  className="shrink-0 rounded-lg bg-ink px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-ink/90"
                >
                  Add
                </button>
              </div>
            )}
          </Panel>
        </div>

        {/* Right pane — header + 2×3 symmetrical 6-card grid (Vocal, Rap, Dance, Stage, Visual, Popularity) */}
        <div className="min-w-0 lg:order-2 order-1">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-[29px] font-extrabold leading-none sm:text-4xl">
                Rating settings
              </h1>
              <p className="mt-2 text-[13px] text-mist sm:text-[14px]">
                Category weights total 100% and blend 80% weighted average with 20% highest sub-attribute.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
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
                  className="rounded-lg border border-line bg-paper px-3.5 py-2 text-[13px] font-semibold text-mist hover:border-ink/30 hover:text-ink"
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

          {/* 6-card 2×3 grid mirroring IdolDetail's exact category + popularity grid */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {CATEGORIES.map((cat) => {
              const shares = sharesOf(subGroup(cat.key));
              return (
                <Panel key={cat.key}>
                  <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-line pb-3">
                    <span className="font-display text-[17px] font-bold">{cat.label}</span>
                    <span className="font-display tnum text-lg font-bold text-mist">100%</span>
                  </div>
                  <div className="space-y-1.5">
                    {cat.subs.map((sub) => {
                      const w = shares[sub.key] ?? 0;
                      return (
                        <div key={sub.key}>
                          <div className="flex items-baseline justify-between gap-3">
                            <label htmlFor={`w-${sub.key}`} className="text-[13px] text-mist">
                              {sub.label}
                            </label>
                            <span className="tnum text-[13px] font-semibold text-ink">{w}%</span>
                          </div>
                          <input
                            id={`w-${sub.key}`}
                            type="range"
                            min={0}
                            max={100}
                            value={w}
                            disabled={!isAdmin}
                            onChange={(e) => setShare(subGroup(cat.key), sub.key, Number(e.target.value))}
                            className="mt-0.5 block h-4 w-full disabled:opacity-40"
                          />
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              );
            })}

            {/* 6th card: Popularity (completes the exact 2×3 grid just like IdolDetail) */}
            <Panel>
              <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-line pb-3">
                <span className="font-display text-[17px] font-bold">Popularity</span>
                <span className="font-display tnum text-lg font-bold text-punch">
                  {driftDraft.driftMax <= 0 ? "Off" : `±${driftDraft.driftMax.toFixed(1)}`}
                </span>
              </div>
              <div className="space-y-2.5">
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <label htmlFor="drift" className="text-[13px] text-mist">
                      Max adjustment
                    </label>
                    <span className="tnum text-[13px] font-semibold text-ink">
                      {driftDraft.driftMax <= 0 ? "0.0 pts" : `±${driftDraft.driftMax.toFixed(1)} pts`}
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
                    className="mt-0.5 block h-4 w-full disabled:opacity-40"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[13px] text-mist">Neutral point</span>
                  <div className="inline-flex rounded-lg border border-line bg-sleeve p-0.5">
                    <button
                      type="button"
                      disabled={!isAdmin || driftDraft.driftMax <= 0}
                      onClick={() => updateDrift({ driftNeutral: driftDraft.driftNeutral ?? 85 })}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors disabled:opacity-40",
                        driftDraft.driftNeutral !== null
                          ? "bg-paper text-ink shadow-xs"
                          : "text-mist hover:text-ink"
                      )}
                    >
                      Fixed
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin || driftDraft.driftMax <= 0}
                      onClick={() => updateDrift({ driftNeutral: null })}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors disabled:opacity-40",
                        driftDraft.driftNeutral === null
                          ? "bg-paper text-ink shadow-xs"
                          : "text-mist hover:text-ink"
                      )}
                    >
                      Median
                    </button>
                  </div>
                </div>

                {driftDraft.driftNeutral !== null ? (
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <label htmlFor="driftNeutral" className="text-[13px] text-mist">
                        Fixed anchor
                      </label>
                      <span className="tnum text-[13px] font-semibold text-ink">
                        {driftDraft.driftNeutral} pts
                      </span>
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
                      className="mt-0.5 block h-4 w-full disabled:opacity-40"
                    />
                  </div>
                ) : (
                  <p className="text-[12px] leading-relaxed text-mist">
                    Centered on the live catalog median ({popularityContext.median.toFixed(1)} pts).
                  </p>
                )}
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
