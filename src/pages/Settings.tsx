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
      setSaveError("Sign in as admin to change the engine.");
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">A&amp;R Engine Settings</h1>
          <p className="mt-1 text-[13px] text-mist">
            Calibrate pillar display weights, popularity drift, and group weighting across the catalog.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saving && <span className="text-[12px] text-mist">Saving…</span>}
          {isAdmin && (
            <button
              onClick={() => {
                if (timerRef.current) clearTimeout(timerRef.current);
                if (driftTimerRef.current) clearTimeout(driftTimerRef.current);
                dirtyRef.current = false;
                driftDirtyRef.current = false;
                setSaving(false);
                void resetConfig().then((msg) => msg && setSaveError(msg));
              }}
              className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-mist hover:text-punch"
            >
              Reset defaults
            </button>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-sleeve px-4 py-3 text-[13px]">
          <span className="text-mist">
            Read-only — sign in as admin to adjust the rating engine.
          </span>
          <a href="#/login" className="font-semibold text-punch hover:underline">
            Admin sign in →
          </a>
        </div>
      )}

      {saveError && (
        <p role="alert" className="mt-4 rounded-xl bg-punch-soft px-4 py-2.5 text-[13px] font-medium text-punch">
          {saveError}
        </p>
      )}

      {/* Custom profile fields */}
      <h2 className="mt-8 font-display text-[16px] font-semibold">Custom profile fields</h2>
      <p className="mt-1 text-[13px] text-mist">
        Fields defined here appear on every idol&apos;s Profile panel and edit form.
      </p>
      <Panel className="mt-4">
        {fieldDefs.length === 0 ? (
          <p className="text-[13px] text-mist">No custom fields yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {fieldDefs.map((f) => (
              <li key={f.id} className="flex items-center justify-between py-2 text-[14px]">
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
          <div className="mt-4 flex gap-2 border-t border-line pt-4">
            <input
              value={newField}
              onChange={(e) => setNewField(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleAddField()}
              placeholder="e.g. MBTI, Height, Nationality…"
              aria-label="New custom field label"
              className="flex-1 rounded-lg border border-line bg-paper px-3 py-1.5 text-[14px] placeholder:text-mist/60 focus:border-ink/40"
            />
            <button
              onClick={() => void handleAddField()}
              className="rounded-lg bg-ink px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-ink/90"
            >
              Add field
            </button>
          </div>
        )}
      </Panel>

      {/* Layer 1 — sub-attribute weights */}
      <h2 className="mt-10 font-display text-[16px] font-semibold">
        Layer 1 — pillar display weights (80% base + 20% signature peak)
      </h2>
      <p className="mt-1 text-[13px] text-mist">
        Shares always sum to 100% per category. Pillar display scores blend 80% weighted base with 20% highest sub-attribute.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {CATEGORIES.map((cat) => {
          const shares = sharesOf(subGroup(cat.key));
          return (
            <Panel key={cat.key} title={cat.label}>
              <div className="space-y-3">
                {cat.subs.map((sub) => {
                  const w = shares[sub.key] ?? 0;
                  return (
                    <div key={sub.key}>
                      <div className="flex items-baseline justify-between text-[13px]">
                        <label htmlFor={`w-${sub.key}`} className="text-mist">{sub.label}</label>
                        <span className="tnum font-semibold">{w}%</span>
                      </div>
                      <input
                        id={`w-${sub.key}`}
                        type="range" min={0} max={100} value={w}
                        disabled={!isAdmin}
                        onChange={(e) => setShare(subGroup(cat.key), sub.key, Number(e.target.value))}
                        className="mt-0.5 w-full disabled:opacity-40"
                      />
                    </div>
                  );
                })}
              </div>
            </Panel>
          );
        })}
      </div>

      {/* Layer 2 & 3 — A&R Scouting Architecture reference */}
      <h2 className="mt-10 font-display text-[16px] font-semibold">
        Layers 2 &amp; 3 — A&amp;R scouting model (read-only reference)
      </h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Panel title="Zero-offset A&R OVR composition">
          <ul className="space-y-2 text-[13px] text-mist">
            <li className="flex justify-between"><span>Peak Weapon (best of 5 domains)</span><span className="tnum font-semibold text-ink">35%</span></li>
            <li className="flex justify-between"><span>Best Craft (Vocal / Rap / Dance)</span><span className="tnum font-semibold text-ink">30%</span></li>
            <li className="flex justify-between"><span>Star Aura (55% Stage + 45% Visual)</span><span className="tnum font-semibold text-ink">20%</span></li>
            <li className="flex justify-between"><span>Live Floor (Stability + Precision)</span><span className="tnum font-semibold text-ink">15%</span></li>
            <li className="flex justify-between border-t border-line pt-2"><span>Lineup Flex Bonus (&gt;87 secondary)</span><span className="tnum font-semibold text-ink">+0 to +2.5</span></li>
          </ul>
        </Panel>
        <Panel title="Domain Main / Lead role gates">
          <ul className="space-y-2 text-[13px] text-mist">
            {(["vocal", "rap", "dance", "stage", "visual"] as CategoryKey[]).map((d) => (
              <li key={d} className="flex justify-between">
                <span className="capitalize">{d}</span>
                <span className="tnum font-semibold text-ink">
                  Main ≥ {DOMAIN_ROLE_GATES[d].main} · Lead ≥ {DOMAIN_ROLE_GATES[d].lead}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* Layer 4 — Popularity Drift */}
      <h2 className="mt-10 font-display text-[16px] font-semibold">
        Layer 4 — popularity drift (market buzz)
      </h2>
      <div className="mt-4 max-w-md">
        <Panel>
          <div className="flex items-baseline justify-between text-[13px]">
            <label htmlFor="drift" className="font-medium">Maximum drift</label>
            <span className="tnum font-semibold">
              {driftDraft.driftMax <= 0 ? "Off (Pure Scout Mode)" : `±${driftDraft.driftMax.toFixed(1)} pts`}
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
            className="mt-1 w-full disabled:opacity-40"
          />

          <div className="mt-5 border-t border-line pt-4">
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="font-medium">Neutral anchor</span>
              <span className="tnum font-semibold">
                {driftDraft.driftNeutral === null
                  ? `Median (${popularityContext.median.toFixed(1)} pts)`
                  : `Fixed (${driftDraft.driftNeutral} pts)`}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isAdmin || driftDraft.driftMax <= 0}
                onClick={() => updateDrift({ driftNeutral: driftDraft.driftNeutral ?? 85 })}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-[12px] transition-colors disabled:opacity-40",
                  driftDraft.driftNeutral !== null
                    ? "border-punch bg-punch-soft/40 font-semibold text-ink"
                    : "border-line bg-paper text-mist hover:border-ink/30"
                )}
              >
                Fixed (50–95)
              </button>
              <button
                type="button"
                disabled={!isAdmin || driftDraft.driftMax <= 0}
                onClick={() => updateDrift({ driftNeutral: null })}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-[12px] transition-colors disabled:opacity-40",
                  driftDraft.driftNeutral === null
                    ? "border-punch bg-punch-soft/40 font-semibold text-ink"
                    : "border-line bg-paper text-mist hover:border-ink/30"
                )}
              >
                Catalog median
              </button>
            </div>

            {driftDraft.driftNeutral !== null && (
              <div className="mt-3">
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
                <div className="mt-1 flex justify-between text-[11px] text-mist tnum">
                  <span>50</span>
                  <span>85</span>
                  <span>95</span>
                </div>
              </div>
            )}
          </div>

          <p className="mt-3 text-[12px] leading-relaxed text-mist">
            {driftDraft.driftMax <= 0
              ? "Pure A&R Scout Mode — overall ratings reflect craft and stage readiness alone."
              : driftDraft.driftNeutral === null
                ? `Centered on live catalog median (${popularityContext.median.toFixed(1)} pts).`
                : `Fixed anchor at ${driftDraft.driftNeutral} pts ensures adding new rookies never shifts existing idols' ratings.`}
          </p>
        </Panel>
      </div>

      {/* Group Division-of-Labor weighting */}
      <h2 className="mt-10 font-display text-[16px] font-semibold">
        Group Stage &amp; Visual weighting
      </h2>
      <p className="mt-1 text-[13px] text-mist">
        Group Vocal, Rap, and Dance always use equal ensemble weights (Division-of-Labor). Choose how members pull Group Stage &amp; Visual aura.
      </p>
      <div className="mt-4 grid max-w-md gap-2">
        {(
          [
            { id: "popularity", label: "Popularity-weighted Stage & Visual", desc: "Bigger spotlight share pulls Stage & Visual aura." },
            { id: "equal", label: "Equal weights across all 5 pillars", desc: "Every member pulls equally on Stage & Visual." },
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
              "rounded-xl border p-3 text-left transition-colors disabled:opacity-50",
              config.groupWeightMode === opt.id
                ? "border-punch bg-punch-soft/40"
                : "border-line bg-paper hover:border-ink/30"
            )}
          >
            <span className="text-[14px] font-semibold">{opt.label}</span>
            <span className="mt-0.5 block text-[12px] text-mist">{opt.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
