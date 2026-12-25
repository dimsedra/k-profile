import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { CATEGORIES, computeOvr, displayRolesForIdol, roleLabel } from "../engine/ovr";
import { OvrBadge, Panel, PentagonChart, PhotoCard, StatBar, statTone } from "../components/ui";
import { navigate } from "../router";
import { cn } from "../utils/cn";

export function IdolDetail({ id }: { id: number }) {
  const { idols, groups, config, popularityContext, deleteIdol, isAdmin, ready } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const breakdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!breakdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (breakdownRef.current && !breakdownRef.current.contains(e.target as Node)) {
        setBreakdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBreakdownOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [breakdownOpen]);

  const idol = idols.find((i) => i.id === id);
  const breakdown = useMemo(
    () => (idol ? computeOvr(idol, config, popularityContext) : null),
    [idol, config, popularityContext]
  );

  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6">
        <p className="font-display font-semibold">Loading scouting sheet…</p>
      </div>
    );
  }

  if (!idol || !breakdown) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6">
        <p className="font-display font-semibold">This scouting sheet doesn't exist</p>
        <p className="mt-2 text-[14px] text-mist">
          The idol may have been removed from the database.
        </p>
        <a href="#/binder" className="mt-4 inline-block font-semibold text-punch">
          Back to the binder
        </a>
      </div>
    );
  }

  const groupId = groups.find(
    (g) => g.name.toLowerCase() === idol.group.toLowerCase()
  )?.id;

  const displayedRoles = displayRolesForIdol(idol, breakdown);
  const subText =
    idol.roles.length > 0
      ? `${idol.group} — ${idol.roles.map((r, i) => `${i + 1}. ${roleLabel(r)}`).join(", ")}`
      : `${idol.group} — ${displayedRoles.chips.join(" · ")} (auto-scouted)`;

  const facts: [string, string][] = [
    ["Real name", idol.realName ?? ""],
    ["Group", idol.group],
    ["Gender", idol.gender],
    ["Generation", `Gen ${idol.generation}`],
    ["Debut year", idol.debutYear ? String(idol.debutYear) : ""],
    ["Agency", idol.agency ?? ""],
  ].filter(([, v]) => v !== "") as [string, string][];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* Left pane — the card and the person */}
        <div className="min-w-0">
          <PhotoCard idol={idol} ovr={breakdown.ovr} roleChips={displayedRoles.chips} />
          {isAdmin && (
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => navigate(`/edit/${idol.id}`)}
                className="flex-1 rounded-lg bg-ink px-3 py-2 text-[14px] font-semibold text-white hover:bg-ink/90"
              >
                Edit sheet
              </button>
              {confirming ? (
                <button
                  onClick={() =>
                    void deleteIdol(idol.id).then((msg) => {
                      if (msg) setRemoveError(msg);
                      else navigate("/binder");
                    })
                  }
                  className="rounded-lg bg-punch px-3 py-2 text-[14px] font-semibold text-white"
                >
                  Confirm removal
                </button>
              ) : (
                <button
                  onClick={() => setConfirming(true)}
                  className="rounded-lg border border-line bg-paper px-3 py-2 text-[14px] font-medium text-mist hover:text-punch"
                >
                  Remove
                </button>
              )}
            </div>
          )}
          {removeError && (
            <p role="alert" className="mt-3 rounded-lg bg-punch-soft px-3 py-2 text-[13px] font-medium text-punch">
              {removeError}
            </p>
          )}

          <Panel className="mt-6" title="Biography">
            <p className="text-[14px] leading-relaxed text-mist">{idol.bio || "No notes yet."}</p>
          </Panel>

          <Panel className="mt-4" title="Profile">
            <dl className="space-y-2.5">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 text-[14px]">
                  <dt className="shrink-0 text-mist">{k}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">
                    {k === "Group" && groupId !== undefined ? (
                      <a href={`#/group/${groupId}`} className="text-punch hover:underline">
                        {v}
                      </a>
                    ) : (
                      v
                    )}
                  </dd>
                </div>
              ))}
              {idol.customFields.map((f) => (
                <div key={f.id} className="flex justify-between gap-4 text-[14px]">
                  <dt className="shrink-0 text-mist">{f.label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">{f.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>

        {/* Right pane — the numbers */}
        <div className="min-w-0">
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-[29px] font-extrabold leading-none sm:text-5xl">
                {idol.stageName}
              </h1>
              <p className="mt-2 truncate text-[12px] text-mist sm:text-[14px]">
                {subText}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3 sm:relative" ref={breakdownRef}>
              <button
                onClick={() => navigate(`/compare/${idol.id}/`)}
                className="rounded-lg border border-line bg-paper px-3.5 py-2 text-[13px] font-semibold text-mist transition-colors hover:border-ink/30 hover:text-ink"
              >
                Compare
              </button>
              <button
                type="button"
                onClick={() => setBreakdownOpen((open) => !open)}
                aria-expanded={breakdownOpen}
                aria-controls="ovr-breakdown-popover"
                aria-label={`Overall rating ${breakdown.ovr}. Click to toggle rating breakdown`}
                className={cn(
                  "group relative cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-holo focus-visible:ring-offset-2",
                  breakdownOpen && "ring-2 ring-holo ring-offset-2"
                )}
              >
                <OvrBadge ovr={breakdown.ovr} size="lg" className="shadow-sm transition-transform group-hover:scale-[1.03]" />
                <span
                  aria-hidden
                  className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border border-line bg-paper text-[10px] font-bold leading-none text-ink shadow-sm"
                >
                  {breakdownOpen ? "×" : "?"}
                </span>
              </button>

              {breakdownOpen && (
                <div
                  id="ovr-breakdown-popover"
                  role="region"
                  aria-label="A&R scouting report"
                  className="absolute left-0 right-0 top-[calc(100%+10px)] z-30 rounded-xl border border-line bg-paper p-3.5 shadow-lg sm:left-auto sm:w-[360px]"
                >
                  <div className="mb-2.5 flex items-baseline justify-between gap-2 border-b border-line pb-2.5">
                    <span className="font-display text-[13px] font-bold text-ink">
                      A&amp;R Scouting Report
                    </span>
                    <span className="tnum text-[11px] text-mist">
                      {breakdown.rawOvr.toFixed(2)} → {breakdown.ovr}
                    </span>
                  </div>

                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.06em] text-mist">
                    5 Domain Fits (10 Signature Profiles)
                  </p>
                  <div className="space-y-1.5">
                    {breakdown.domainFits.map((fit, i) => (
                      <div
                        key={fit.domain}
                        className="grid grid-cols-[minmax(120px,auto)_1fr_36px_44px] items-center gap-2 text-[12px] tnum"
                      >
                        <span className="truncate font-semibold text-ink">
                          {fit.profileLabel}
                        </span>
                        <div className="h-1.5 overflow-hidden rounded-full bg-sleeve">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              fit.isActive ? "bg-punch" : i === 0 ? "bg-holo" : "bg-ink/35"
                            )}
                            style={{ width: `${Math.max(4, Math.min(100, ((fit.score - 50) / 50) * 100))}%` }}
                          />
                        </div>
                        <span className="text-right font-semibold text-ink">
                          {fit.score.toFixed(1)}
                        </span>
                        <span
                          className={cn(
                            "text-right text-[10px] font-bold uppercase",
                            fit.tier === "main"
                              ? "text-punch"
                              : fit.tier === "lead"
                                ? "text-holo"
                                : "text-mist"
                          )}
                        >
                          {fit.tier ?? "—"}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="my-2.5 h-px bg-line" />

                  <div className="space-y-1.5 text-[12px] tnum">
                    <div className="flex items-center justify-between">
                      <span className="text-mist">Peak Weapon (35%)</span>
                      <span className="font-semibold text-ink">{breakdown.peakWeapon.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-mist">Best Craft · Voc/Rap/Dnc (30%)</span>
                      <span className="font-semibold text-ink">{breakdown.bestCraft.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-mist">Star Aura · Stg/Vis (20%)</span>
                      <span className="font-semibold text-ink">{breakdown.starAura.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-mist">Live Floor · Stab/Prec (15%)</span>
                      <span className="font-semibold text-ink">{breakdown.liveFloor.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-mist">Lineup Flex Bonus (&gt;87)</span>
                      <span className={cn("font-semibold", breakdown.flexBonus > 0 ? "text-emerald-600" : "text-mist")}>
                        +{breakdown.flexBonus.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-mist">
                        Popularity drift{" "}
                        {config.driftMax <= 0
                          ? "(off)"
                          : config.driftNeutral === null
                            ? `(${idol.popularity} vs median ${breakdown.popularityNeutral.toFixed(1)})`
                            : `(${idol.popularity} vs ${breakdown.popularityNeutral})`}
                      </span>
                      <span
                        className={cn(
                          "font-bold",
                          breakdown.drift > 0
                            ? "text-emerald-600"
                            : breakdown.drift < 0
                              ? "text-punch"
                              : "text-mist"
                        )}
                      >
                        {breakdown.drift >= 0 ? "+" : ""}
                        {breakdown.drift.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between rounded-lg bg-sleeve px-2.5 py-2 text-[12px] font-bold text-ink tnum">
                    <span>
                      Scout {breakdown.scoutGrade.toFixed(2)}{" "}
                      {breakdown.drift >= 0 ? "+" : "−"}{" "}
                      {Math.abs(breakdown.drift).toFixed(2)}
                    </span>
                    <span>
                      {breakdown.rawOvr.toFixed(2)} → {breakdown.ovr}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* How the rating is built + attribute pentagon */}
          <div className="mt-6 grid gap-4 xl:grid-cols-[260px_1fr]">
            <Panel>
              <PentagonChart values={breakdown.cats} />
            </Panel>
            <Panel title="Scouting archetype">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                <div>
                  <span className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl text-ink">
                    {breakdown.archetype.title}
                  </span>
                  {breakdown.archetype.subtitle && (
                    <span className="ml-2.5 text-[13px] font-semibold text-punch">
                      · {breakdown.archetype.subtitle}
                    </span>
                  )}
                </div>
                <span className="text-[12px] font-semibold text-mist uppercase tracking-wider">
                  {breakdown.archetype.activeDomains.length} of 5 Main domains
                </span>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-mist">
                {breakdown.archetype.description}
              </p>

              {breakdown.naturalRoles.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-mist">
                    Natural scouted roles
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {breakdown.naturalRoles.map((nr) => (
                      <span
                        key={nr.domain}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold",
                          nr.tier === "main"
                            ? "border-punch/30 bg-punch-soft/40 text-ink"
                            : "border-line bg-sleeve text-ink"
                        )}
                      >
                        <span>{nr.label}</span>
                        <span className="tnum text-[11px] text-mist">{Math.round(nr.score)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {breakdown.signals.length > 0 && (
                <div className="mt-4 border-t border-line pt-3.5 space-y-2">
                  {breakdown.signals.map((sig) => (
                    <div key={sig.id} className="flex items-baseline gap-2 text-[12px]">
                      <span className="shrink-0 rounded-md bg-holo-soft px-2 py-0.5 text-[11px] font-bold text-holo">
                        {sig.label}
                      </span>
                      <span className="text-mist">{sig.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* Categories + atomic breakdown */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {CATEGORIES.map((cat) => (
              <Panel key={cat.key}>
                <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-line pb-3">
                  <span className="font-display text-[17px] font-bold">{cat.label}</span>
                  <span className={cn("font-display tnum text-2xl font-bold", statTone(breakdown.cats[cat.key]))}>
                    {Math.round(breakdown.cats[cat.key])}
                  </span>
                </div>
                <div className="space-y-3">
                  {cat.subs.map((s) => (
                    <StatBar key={s.key} label={s.label} value={idol.attrs[s.key] ?? 50} />
                  ))}
                </div>
              </Panel>
            ))}
            <Panel>
              <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-line pb-3">
                <span className="font-display text-[17px] font-bold">Popularity</span>
                <span className={cn("font-display tnum text-2xl font-bold", statTone(idol.popularity))}>
                  {idol.popularity}
                </span>
              </div>
              <StatBar label="Fandom score" value={idol.popularity} min={0} max={100} />
              <p className="mt-4 text-[12px] leading-relaxed text-mist">
                {config.driftMax <= 0
                  ? "Popularity drift is currently disabled in Settings; overall rating reflects craft alone."
                  : config.driftNeutral === null
                    ? `Popularity is measured from 0 to 100 and drifts the overall rating by at most ±${config.driftMax} points around the live catalog median (${breakdown.popularityNeutral.toFixed(1)} pts).`
                    : `Popularity is measured from 0 to 100 and drifts the overall rating by at most ±${config.driftMax} points around the neutral mark (${breakdown.popularityNeutral} pts).`}
              </p>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
