import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { Panel, PentagonChart, PhotoCard, Portrait, SearchInput, statTone } from "../components/ui";
import { computeOvr, CATEGORIES, roleLabel, type CategoryKey, type Idol } from "../engine/ovr";
import { navigate } from "../router";
import { cn } from "../utils/cn";

type RatedIdol = { idol: Idol; cats: Record<CategoryKey, number>; rawOvr: number; ovr: number };

interface QuickMatchup {
  key: string;
  tag: string;
  a: Idol;
  b: Idol;
  meta: string;
}

/**
 * Derive 3 dynamic matchup presets from the live catalog.
 * If one idol leads both categories in a cross-category pair, keep them on
 * their stronger category and pick the runner-up for the opposite side.
 */
function buildQuickMatchups(rated: RatedIdol[]): QuickMatchup[] {
  if (rated.length < 2) return [];
  const out: QuickMatchup[] = [];

  const byOvr = [...rated].sort((x, y) => y.rawOvr - x.rawOvr || x.idol.id - y.idol.id);
  out.push({
    key: "ovr",
    tag: "Top 1 vs Top 2 OVR",
    a: byOvr[0].idol,
    b: byOvr[1].idol,
    meta: `${byOvr[0].ovr} vs ${byOvr[1].ovr}`,
  });

  const pickPair = (
    catA: CategoryKey,
    catB: CategoryKey,
    labelA: string,
    labelB: string,
    tag: string
  ) => {
    const rankA = [...rated].sort(
      (x, y) => y.cats[catA] - x.cats[catA] || y.rawOvr - x.rawOvr || x.idol.id - y.idol.id
    );
    const rankB = [...rated].sort(
      (x, y) => y.cats[catB] - x.cats[catB] || y.rawOvr - x.rawOvr || x.idol.id - y.idol.id
    );
    let pickA = rankA[0];
    let pickB = rankB[0];
    if (pickA.idol.id === pickB.idol.id) {
      if (pickA.cats[catA] >= pickB.cats[catB]) {
        pickB = rankB.find((r) => r.idol.id !== pickA.idol.id)!;
      } else {
        pickA = rankA.find((r) => r.idol.id !== pickB.idol.id)!;
      }
    }
    out.push({
      key: `${catA}-${catB}`,
      tag,
      a: pickA.idol,
      b: pickB.idol,
      meta: `${labelA} ${Math.round(pickA.cats[catA])} vs ${labelB} ${Math.round(pickB.cats[catB])}`,
    });
  };

  pickPair("vocal", "rap", "Vocal", "Rap", "Vocal × Rap");
  pickPair("stage", "visual", "Stage", "Visual", "Stage × Visual");
  return out;
}

export function Compare({ a, b }: { a?: string; b?: string }) {
  const { idols, config, popularityContext, ready } = useStore();
  const idolA = idols.find((i) => String(i.id) === a);
  const idolB = idols.find((i) => String(i.id) === b);
  // Mobile stepped flow when both idols are already selected.
  const [editing, setEditing] = useState<"a" | "b" | null>(null);

  const rated = useMemo<RatedIdol[]>(
    () =>
      idols.map((idol) => {
        const res = computeOvr(idol, config, popularityContext);
        return { idol, cats: res.cats, rawOvr: res.rawOvr, ovr: res.ovr };
      }),
    [idols, config, popularityContext]
  );

  const matchups = useMemo(() => buildQuickMatchups(rated), [rated]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <p className="py-20 text-center font-display font-semibold">Loading comparison…</p>
      </div>
    );
  }

  const sameIds = !!a && !!b && a === b;
  const showStats = !!idolA && !!idolB && !sameIds;
  const activeSlot = editing ?? (!idolA ? "a" : !idolB ? "b" : null);
  const breakA = idolA ? computeOvr(idolA, config, popularityContext) : null;
  const breakB = idolB ? computeOvr(idolB, config, popularityContext) : null;
  const subA = idolA
    ? `${idolA.group} — ${idolA.roles.map((r, i) => `${i + 1}. ${roleLabel(r)}`).join(", ")}`
    : "";
  const subB = idolB
    ? `${idolB.group} — ${idolB.roles.map((r, i) => `${i + 1}. ${roleLabel(r)}`).join(", ")}`
    : "";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-2xl font-bold">Compare idols</h1>
      <p className="mt-1 text-[13px] text-mist">
        Pick two idols to line up their stats side by side.
      </p>

      {!showStats ? (
        <>
          {/* Option C — Inline Face-Off Preview */}
          <div className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,240px)_minmax(0,260px)] md:justify-center md:gap-6">
            <FaceOffCard
              side="a"
              label="Idol A"
              idol={idolA}
              ovr={breakA?.ovr}
              excludeId={idolB?.id}
              missingNotice={a && !idolA ? "Couldn't find that idol — pick another." : undefined}
              onPick={(id) => navigate(`/compare/${id}/${b ?? ""}`)}
            />
            <GhostRadar
              catsA={breakA?.cats}
              catsB={breakB?.cats}
              caption={
                idolA && !idolB
                  ? "Pick Idol B to overlay radar"
                  : !idolA && idolB
                    ? "Pick Idol A to overlay radar"
                    : "Radar overlay appears here"
              }
            />
            <FaceOffCard
              side="b"
              label="Idol B"
              idol={idolB}
              ovr={breakB?.ovr}
              excludeId={idolA?.id}
              missingNotice={b && !idolB ? "Couldn't find that idol — pick another." : undefined}
              onPick={(id) => navigate(a ? `/compare/${a}/${id}` : `/compare/${id}/`)}
            />
          </div>

          {sameIds && (
            <p role="alert" className="mx-auto mt-4 max-w-2xl rounded-lg bg-punch-soft px-3 py-2 text-center text-[13px] font-medium text-punch">
              Pick two different idols to compare.
            </p>
          )}

          {matchups.length > 0 && (
            <div className="mt-8 border-t border-line pt-6">
              <p className="text-center text-[11px] font-bold uppercase tracking-widest text-mist">
                Quick matchups
              </p>
              <div className="mx-auto mt-3 grid max-w-3xl gap-3 sm:grid-cols-3">
                {matchups.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => navigate(`/compare/${m.a.id}/${m.b.id}`)}
                    className="rounded-xl border border-line bg-paper px-4 py-3 text-center transition-colors hover:border-punch/40 hover:bg-punch-soft/30"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-punch">
                      {m.tag}
                    </p>
                    <p className="mt-1 font-display text-[12px] font-bold text-ink">
                      {m.a.stageName}
                      <span className="mx-1.5 font-body text-[10px] font-semibold uppercase text-mist">
                        vs
                      </span>
                      {m.b.stageName}
                    </p>
                    <p className="tnum mt-0.5 text-[11px] text-mist">{m.meta}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Desktop: both slots side by side */}
          <div className="mt-5 hidden grid-cols-2 gap-3 sm:grid">
            <IdolSlot
              label="Idol A"
              idol={idolA}
              excludeId={idolB?.id}
              onPick={(id) => navigate(`/compare/${id}/${b ?? ""}`)}
            />
            <IdolSlot
              label="Idol B"
              idol={idolB}
              excludeId={idolA?.id}
              onPick={(id) => navigate(a ? `/compare/${a}/${id}` : `/compare/${id}/`)}
            />
          </div>
          {/* Mobile: stepped flow, one slot at a time */}
          <div className="mt-5 sm:hidden">
            {activeSlot === "a" && (
              <IdolSlot
                label="Idol A"
                idol={idolA}
                excludeId={idolB?.id}
                onPick={(id) => {
                  setEditing(null);
                  navigate(`/compare/${id}/${b ?? ""}`);
                }}
              />
            )}
            {activeSlot === "b" && idolA && (
              <div>
                <button
                  onClick={() => setEditing("a")}
                  aria-label="Change idol A"
                  className="flex w-full items-center gap-2 rounded-xl border border-line bg-paper p-2 text-left"
                >
                  <span className="h-7 w-7 shrink-0 overflow-hidden rounded-lg">
                    <Portrait idol={idolA} className="h-full w-full" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                    {idolA.stageName}
                  </span>
                  <span className="shrink-0 text-[12px] font-medium text-mist">Change</span>
                </button>
                <div className="mt-2">
                  <IdolSlot
                    label="Idol B"
                    idol={idolB}
                    excludeId={idolA.id}
                    onPick={(id) => {
                      setEditing(null);
                      navigate(`/compare/${a}/${id}`);
                    }}
                  />
                </div>
              </div>
            )}
            {activeSlot === null && idolA && idolB && (
              <div className="grid grid-cols-2 gap-2">
                <MiniChip label="A" idol={idolA} onChange={() => setEditing("a")} />
                <MiniChip label="B" idol={idolB} onChange={() => setEditing("b")} />
              </div>
            )}
          </div>
        </>
      )}

      {showStats && idolA && idolB && breakA && breakB && (
        <>
          {/* Mobile: small photocards side by side */}
          <div className="mt-6 grid grid-cols-2 gap-4 sm:hidden">
            <PhotoCard idol={idolA} ovr={breakA.ovr} />
            <PhotoCard idol={idolB} ovr={breakB.ovr} />
          </div>
          {/* Desktop: profile-style mirrored headers, photos on the outer sides */}
          <div className="mt-6 hidden grid-cols-2 gap-8 sm:grid">
            <div className="flex min-w-0 items-center gap-4">
              <a href={`#/idol/${idolA.id}`} aria-label={`Open ${idolA.stageName}`} className="h-28 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-line">
                <Portrait idol={idolA} className="h-full w-full" />
              </a>
              <span className="min-w-0 flex-1">
                <a href={`#/idol/${idolA.id}`} className="block truncate font-display text-3xl font-extrabold leading-none hover:text-punch lg:text-4xl">
                  {idolA.stageName}
                </a>
                <span className="mt-2 block truncate text-[14px] text-mist">{subA}</span>
              </span>
            </div>
            <div className="flex min-w-0 items-center justify-end gap-4">
              <span className="min-w-0 flex-1 text-right">
                <a href={`#/idol/${idolB.id}`} className="block truncate font-display text-3xl font-extrabold leading-none hover:text-punch lg:text-4xl">
                  {idolB.stageName}
                </a>
                <span className="mt-2 block truncate text-[14px] text-mist">{subB}</span>
              </span>
              <a href={`#/idol/${idolB.id}`} aria-label={`Open ${idolB.stageName}`} className="h-28 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-line">
                <Portrait idol={idolB} className="h-full w-full" />
              </a>
            </div>
          </div>
          <Panel title="Stats" className="mt-4">
            <VersusRow label="Overall rating" a={breakA.ovr} b={breakB.ovr} strong />
            <div className="mt-3 flex flex-col items-center border-t border-line pt-3">
              <PentagonChart values={breakA.cats} valuesB={breakB.cats} size={280} />
              <div className="mt-1 flex max-w-full items-center justify-center gap-4 text-[13px] text-mist">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-punch" />
                  <span className="truncate">{idolA.stageName}</span>
                </span>
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-holo" />
                  <span className="truncate">{idolB.stageName}</span>
                </span>
              </div>
            </div>
            <div className="mt-3 space-y-4">
              {CATEGORIES.map((c) => (
                <div key={c.key} className="border-t border-line pt-3">
                  <VersusRow label={c.label} a={breakA.cats[c.key]} b={breakB.cats[c.key]} strong />
                  <div className="mt-2 space-y-2">
                    {c.subs.map((s) => (
                      <VersusRow
                        key={s.key}
                        label={s.label}
                        a={idolA.attrs[s.key] ?? 50}
                        b={idolB.attrs[s.key] ?? 50}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className="border-t border-line pt-3">
    <div className="grid min-h-10 grid-cols-[1fr_9rem_1fr] items-center gap-x-3 text-[14px] sm:grid-cols-[1fr_12rem_1fr]">
                  <span className="truncate text-right font-medium">{roleLabel(idolA.roles[0] ?? "")}</span>
                  <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap px-1 text-center text-[13px] text-mist">Primary role</span>
                  <span className="truncate text-left font-medium">{roleLabel(idolB.roles[0] ?? "")}</span>
                </div>
                <div className="mt-2 grid min-h-10 grid-cols-[1fr_9rem_1fr] items-center gap-x-3 text-[14px] sm:grid-cols-[1fr_12rem_1fr]">
                  <span className="truncate text-right font-medium">{breakA.archetype.title}</span>
                  <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap px-1 text-center text-[13px] text-mist">Archetype</span>
                  <span className="truncate text-left font-medium">{breakB.archetype.title}</span>
                </div>
                <div className="mt-2">
                  <VersusRow label="Popularity" a={idolA.popularity} b={idolB.popularity} />
                </div>
              </div>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}

function MiniChip({ label, idol, onChange }: { label: string; idol: Idol; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      aria-label={`Change idol ${label}`}
      className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-paper p-2 text-left"
    >
      <span className="h-8 w-8 shrink-0 overflow-hidden rounded-lg">
        <Portrait idol={idol} className="h-full w-full" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-widest text-mist">
          {label}
        </span>
        <span className="block truncate text-[13px] font-semibold">{idol.stageName}</span>
      </span>
    </button>
  );
}

/** Delta treatment by gap size: near-ties fade out, big gaps shout in the leader's side color. */
function deltaTone(d: number): string {
  const m = Math.abs(d);
  if (m < 0.05) return "text-mist/50";
  if (m < 3) return "text-mist/70";
  if (m < 7) return `font-semibold ${d > 0 ? "text-punch/80" : "text-holo/80"}`;
  return `font-bold ${d > 0 ? "text-punch" : "text-holo"}`;
}

function VersusRow({ label, a, b, decimals = 0, strong = false }: { label: string; a: number; b: number; decimals?: number; strong?: boolean }) {
  const dispA = decimals === 0 ? Math.round(a) : Number(a.toFixed(decimals));
  const dispB = decimals === 0 ? Math.round(b) : Number(b.toFixed(decimals));
  const d = dispA - dispB;
  const fmt = (v: number) => v.toFixed(decimals);
  const pct = (v: number) =>
    `${Math.max(2, Math.min(100, ((Math.round(v) - 40) / 59) * 100))}%`;
  return (
                <div className="grid min-h-10 grid-cols-[1fr_9rem_1fr] items-center gap-x-3 text-[14px] sm:grid-cols-[1fr_12rem_1fr]">
      <span className="flex min-w-0 items-center justify-end gap-2">
        <span className="hidden h-1.5 flex-1 rounded-full bg-line sm:block" aria-hidden>
          <span className="ml-auto block h-full rounded-full bg-punch" style={{ width: pct(dispA) }} />
        </span>
        <span className={cn("tnum w-10 shrink-0 text-right font-semibold sm:w-14", strong ? "font-display text-base font-bold sm:text-xl" : "text-[15px] sm:text-lg", d > 0 && statTone(dispA))}>
          {fmt(dispA)}
        </span>
      </span>
      <span className="flex min-w-0 flex-col items-center px-1">
        <span className={cn("max-w-full overflow-hidden text-ellipsis whitespace-nowrap", strong ? "font-display text-[13px] font-bold sm:text-base" : "text-[13px] text-mist sm:text-sm")}>
          {label}
        </span>
        <span className={cn("tnum text-[11px] sm:text-xs", deltaTone(d))}>
          {d === 0 ? "—" : `${d > 0 ? "+" : "−"}${fmt(Math.abs(d))}`}
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("tnum w-10 shrink-0 text-left font-semibold sm:w-14", strong ? "font-display text-base font-bold sm:text-xl" : "text-[15px] sm:text-lg", d < 0 && statTone(dispB))}>
          {fmt(dispB)}
        </span>
        <span className="hidden h-1.5 flex-1 rounded-full bg-line sm:block" aria-hidden>
          <span className="block h-full rounded-full bg-holo" style={{ width: pct(dispB) }} />
        </span>
      </span>
    </div>
  );
}

function IdolSearchBox({
  label,
  excludeId,
  placeholder = "Search idol…",
  onPick,
}: {
  label: string;
  excludeId: number | undefined;
  placeholder?: string;
  onPick: (id: number) => void;
}) {
  const { idols } = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const query = q.trim().toLowerCase();
  const matches = useMemo(
    () =>
      idols
        .filter(
          (i) =>
            i.id !== excludeId &&
            (!query || i.stageName.toLowerCase().includes(query))
        )
        .slice(0, 6),
    [idols, excludeId, query]
  );

  return (
    <div className="relative">
      <SearchInput
        value={q}
        onChange={(v) => {
          setQ(v);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches.length > 0) {
            e.preventDefault();
            onPick(matches[0].id);
          } else if (e.key === "Escape") {
            setQ("");
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        ariaLabel={`Pick ${label}`}
        role="combobox"
        ariaExpanded={open}
        ariaControls={`compare-${label}-results`}
        dense
      />
      {open && (
        <ul
          id={`compare-${label}-results`}
          role="listbox"
          aria-label={`${label} results`}
          className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-60 overflow-auto rounded-xl border border-line bg-paper p-1.5 shadow-lg"
        >
          {matches.map((m) => (
            <li key={m.id} role="option" aria-selected={false}>
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  onPick(m.id);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-sleeve"
              >
                <span className="h-8 w-8 shrink-0 overflow-hidden rounded-md">
                  <Portrait idol={m} className="h-full w-full" />
                </span>
                <span className="truncate font-display text-[14px] font-semibold">
                  {m.stageName}
                </span>
                <span className="truncate text-[12px] text-mist">{m.group}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && (
            <li className="px-3 py-6 text-center text-[13px] text-mist">
              No matches for “{q.trim()}”.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function FaceOffCard({
  side,
  label,
  idol,
  ovr,
  excludeId,
  missingNotice,
  onPick,
}: {
  side: "a" | "b";
  label: string;
  idol: Idol | undefined;
  ovr: number | undefined;
  excludeId: number | undefined;
  missingNotice?: string;
  onPick: (id: number) => void;
}) {
  const [picking, setPicking] = useState(!idol);

  useEffect(() => {
    setPicking(!idol);
  }, [idol?.id]);

  if (idol && ovr !== undefined && !picking) {
    return (
      <div className="mx-auto w-full max-w-[260px]">
        <PhotoCard idol={idol} ovr={ovr} href={`#/idol/${idol.id}`} />
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="mt-2.5 w-full rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-semibold text-mist transition-colors hover:border-ink/30 hover:text-ink"
        >
          Change {label}
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative mx-auto flex aspect-[2/3] w-full max-w-[260px] flex-col justify-between rounded-[17px] border-[1.5px] border-dashed p-4",
        side === "a"
          ? "border-punch/35 bg-gradient-to-b from-paper via-punch-soft/35 to-punch-soft/60"
          : "border-holo/35 bg-gradient-to-b from-paper via-holo-soft/35 to-holo-soft/60"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-10 items-center justify-center rounded-lg border border-dashed border-line bg-paper/85 px-2 py-1 font-display text-[12px] font-bold text-mist/60">
          --
        </span>
        {idol && (
          <button
            type="button"
            onClick={() => setPicking(false)}
            className="text-[11px] font-semibold text-mist hover:text-ink"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="my-auto py-4">
        <p
          className={cn(
            "mb-2 text-center text-[10px] font-bold uppercase tracking-widest",
            side === "a" ? "text-punch" : "text-holo"
          )}
        >
          {label}
        </p>
        <IdolSearchBox
          label={label}
          excludeId={excludeId}
          placeholder={`Search ${label}…`}
          onPick={(id) => {
            setPicking(false);
            onPick(id);
          }}
        />
        <p className="mt-2 text-center text-[11px] text-mist">
          Type a name or pick a matchup below
        </p>
        {missingNotice && (
          <p role="alert" className="mt-2 text-center text-[12px] font-medium text-punch">
            {missingNotice}
          </p>
        )}
      </div>

      <div className="space-y-1.5" aria-hidden>
        <div className="h-3 w-2/3 rounded-md bg-ink/10" />
        <div className="h-2.5 w-2/5 rounded-md bg-ink/8" />
        <div className="flex gap-1.5 pt-0.5">
          <span className="h-4 w-12 rounded bg-ink/8" />
          <span className="h-4 w-14 rounded bg-ink/8" />
        </div>
      </div>
    </div>
  );
}

const GHOST_ORDER: CategoryKey[] = ["vocal", "rap", "dance", "stage", "visual"];
const GHOST_SHORT: Record<CategoryKey, string> = {
  vocal: "VOC",
  rap: "RAP",
  dance: "DNC",
  stage: "STG",
  visual: "VIS",
};

function GhostRadar({
  catsA,
  catsB,
  caption,
}: {
  catsA?: Record<CategoryKey, number>;
  catsB?: Record<CategoryKey, number>;
  caption: string;
}) {
  const c = 90;
  const R = 64;
  const polar = (i: number, radius: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [c + radius * Math.cos(a), c + radius * Math.sin(a)];
  };
  const radiusOf = (v: number) => R * Math.max(0, Math.min(1, (v - 40) / 60));
  const poly = (vals: number[]) => vals.map((v, i) => polar(i, v).join(",")).join(" ");

  return (
    <div className="mx-auto w-full max-w-[240px] rounded-2xl border border-dashed border-line bg-paper/90 px-3 py-5 text-center md:mt-[76px]">
      <svg
        viewBox="-14 -14 208 208"
        width="180"
        height="180"
        role="img"
        aria-label="Preview attribute radar"
        className="mx-auto block h-auto max-w-full"
      >
        {[40, 60, 80, 100].map((grid) => (
          <polygon
            key={grid}
            points={poly(GHOST_ORDER.map(() => radiusOf(grid)))}
            fill="none"
            stroke="var(--color-line)"
            strokeWidth="1.1"
          />
        ))}
        {GHOST_ORDER.map((_, i) => {
          const [x, y] = polar(i, R);
          return (
            <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--color-line)" strokeWidth="1" />
          );
        })}
        {catsA ? (
          <polygon
            points={poly(GHOST_ORDER.map((k) => radiusOf(catsA[k])))}
            fill="var(--color-punch)"
            fillOpacity="0.22"
            stroke="var(--color-punch)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : catsB ? (
          <polygon
            points={poly(GHOST_ORDER.map((k) => radiusOf(catsB[k])))}
            fill="var(--color-holo)"
            fillOpacity="0.2"
            stroke="var(--color-holo)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : (
          <polygon
            points={poly([46, 38, 42, 48, 52])}
            fill="var(--color-punch)"
            fillOpacity="0.09"
            stroke="var(--color-punch)"
            strokeOpacity="0.35"
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />
        )}
        {GHOST_ORDER.map((k, i) => {
          const [lx, ly] = polar(i, R + 16);
          return (
            <text
              key={k}
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="var(--color-mist)"
              fillOpacity="0.7"
            >
              {GHOST_SHORT[k]}
            </text>
          );
        })}
      </svg>
      <p className="mt-2 text-[11px] font-medium text-mist">{caption}</p>
    </div>
  );
}

function IdolSlot({
  label,
  idol,
  excludeId,
  missingNotice,
  onPick,
}: {
  label: string;
  idol: Idol | undefined;
  excludeId: number | undefined;
  missingNotice?: string;
  onPick: (id: number) => void;
}) {
  const [picking, setPicking] = useState(!idol);

  useEffect(() => {
    setPicking(!idol);
  }, [idol?.id]);

  if (idol && !picking) {
    return (
      <div className="rounded-xl border border-line bg-paper p-2 sm:p-3">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-mist sm:text-[12px]">{label}</p>
        <div className="mt-2 flex items-center gap-2">
          <span className="h-8 w-8 shrink-0 overflow-hidden rounded-lg sm:h-10 sm:w-10">
            <Portrait idol={idol} className="h-full w-full" />
          </span>
          <span className="min-w-0 flex-1 truncate font-display text-[13px] font-semibold sm:text-[15px]">
            {idol.stageName}
          </span>
        </div>
        <button
          onClick={() => setPicking(true)}
          className="mt-2 w-full rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-mist hover:text-ink sm:text-[13px]"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-paper p-2 sm:p-3">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-mist sm:text-[12px]">{label}</p>
      <div className="mt-2">
        <IdolSearchBox
          label={label}
          excludeId={excludeId}
          onPick={onPick}
        />
      </div>
      {missingNotice && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-punch">
          {missingNotice}
        </p>
      )}
    </div>
  );
}
