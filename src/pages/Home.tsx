import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { CATEGORIES, computeOvr, displayRolesForIdol } from "../engine/ovr";
import { OvrBadge, PhotoCard, Portrait, statTone } from "../components/ui";
import { cn } from "../utils/cn";

export function Home() {
  const { idols, config, popularityContext, ready, groups: groupList, groupStats, groupMemberIds } = useStore();

  const rated = useMemo(
    () =>
      idols
        .map((idol) => {
          const b = computeOvr(idol, config, popularityContext);
          return { idol, rawOvr: b.rawOvr, ovr: b.ovr, primaryRole: displayRolesForIdol(idol, b).primaryLabel };
        })
        .sort((a, b) => b.rawOvr - a.rawOvr || a.idol.id - b.idol.id),
    [idols, config, popularityContext]
  );

  // Pick 3 random distinct idols once per visit so every idol gets featured;
  // keep the hand stable while the user stays on Home.
  const [heroIds, setHeroIds] = useState<number[]>([]);
  useEffect(() => {
    if (idols.length === 0) return;
    setHeroIds((prev) => {
      if (prev.length > 0 && prev.every((id) => idols.some((i) => i.id === id))) {
        return prev;
      }
      const pool = idols.map((i) => i.id);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool.slice(0, 3);
    });
  }, [idols]);

  const heroHand = useMemo(() => {
    const picked = new Set(heroIds);
    return rated.filter((r) => picked.has(r.idol.id));
  }, [rated, heroIds]);

  const top = rated[0];
  const popular = useMemo(
    () =>
      [...rated].sort((a, b) => b.idol.popularity - a.idol.popularity)[0],
    [rated]
  );

  const groupCount = useMemo(
    () => new Set(idols.filter((i) => i.group !== "Solo").map((i) => i.group)).size,
    [idols]
  );
  const soloists = idols.filter((i) => i.group === "Solo").length;

  const topGroup = useMemo(() => {
    let best: { id: number; name: string; rawOvr: number; ovr: number; count: number } | null = null;
    for (const g of groupList) {
      const stats = groupStats(g.id);
      if (!stats) continue;
      const count = groupMemberIds(g.id).length;
      if (!best || stats.rawOvr > best.rawOvr) {
        best = { id: g.id, name: g.name, rawOvr: stats.rawOvr, ovr: stats.ovr, count };
      }
    }
    return best;
  }, [groupList, groupStats, groupMemberIds]);

  const leaders = useMemo(
    () =>
      CATEGORIES.map((cat) => {
        let best: { idol: (typeof idols)[number]; value: number } | null = null;
        for (const idol of idols) {
          const v = computeOvr(idol, config, popularityContext).cats[cat.key];
          if (!best || v > best.value) best = { idol, value: v };
        }
        return { cat, best };
      }),
    [idols, config, popularityContext]
  );

  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6">
        <p className="font-display font-semibold">Loading catalog…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Hero — giant type left, fanned 3-card random hand right */}
      <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div className="max-w-xl">
          <h1 className="text-balance font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl sm:leading-[1.02]">
            Scout idols like athletes.
            <br />
            Keep them like <span className="text-punch">photocards.</span>
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-mist">
            K-Profile keeps a scouting sheet on every idol you follow — twenty
            atomic attributes, ranked roles, and a three-tier overall rating —
            then prints it all onto a collectible card.
          </p>
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-6">
            <div>
              <dd className="font-display tnum text-4xl font-extrabold">{idols.length}</dd>
              <dt className="mt-1 text-[13px] text-mist">idols cataloged</dt>
            </div>
            <div>
              <dd className="font-display tnum text-4xl font-extrabold">{groupCount}</dd>
              <dt className="mt-1 text-[13px] text-mist">groups on file</dt>
            </div>
            {soloists > 0 && (
              <div>
                <dd className="font-display tnum text-4xl font-extrabold">{soloists}</dd>
                <dt className="mt-1 text-[13px] text-mist">soloists</dt>
              </div>
            )}
          </dl>
        </div>
        {heroHand.length > 0 && <HeroFan cards={heroHand} />}
      </div>

      {/* Highlights — one panel, divider rows instead of boxes */}
      {top && popular && (
        <div className="mt-14 rounded-2xl border border-line bg-paper px-5 py-2">
          <SpotlightRow
            first
            heading="Top performer"
            href={`#/idol/${top.idol.id}`}
            portrait={<Portrait idol={top.idol} className="h-full w-full" />}
            name={top.idol.stageName}
            sub={`${top.idol.group} — ${top.primaryRole}`}
            metric={<OvrBadge ovr={top.ovr} size="md" />}
          />
          {topGroup && (
            <SpotlightRow
              heading="Top group"
              href={`#/group/${topGroup.id}`}
              portrait={
                <Portrait
                  idol={{
                    stageName: topGroup.name,
                    photo: groupList.find((g) => g.id === topGroup.id)?.photo,
                  }}
                  className="h-full w-full"
                />
              }
              name={topGroup.name}
              sub={`${topGroup.count} members`}
              metric={<OvrBadge ovr={topGroup.ovr} size="md" />}
            />
          )}
          <SpotlightRow
            heading="Fandom powerhouse"
            href={`#/idol/${popular.idol.id}`}
            portrait={<Portrait idol={popular.idol} className="h-full w-full" />}
            name={popular.idol.stageName}
            sub={`${popular.idol.group} — ${popular.primaryRole}`}
            metric={
              <span className={cn("font-display tnum text-xl font-bold", statTone(popular.idol.popularity))}>
                {popular.idol.popularity}
              </span>
            }
          />
        </div>
      )}

      {/* League leaders — one panel, compact rows */}
      {leaders.some((l) => l.best) && (
        <div className="mt-10 rounded-2xl border border-line bg-paper px-5 py-2">
          <p className="py-3 text-[13px] text-mist">
            <span className="font-display text-[15px] font-semibold text-ink">League leaders</span>
            {" — "}best in each category, across the whole catalog.
          </p>
          {leaders.map(
            ({ cat, best }) =>
              best && (
                <a
                  key={cat.key}
                  href={`#/idol/${best.idol.id}`}
                  className="flex items-center gap-3 border-t border-line/70 py-2.5"
                >
                  <span className="w-28 shrink-0 text-[13px] text-mist">{cat.label}</span>
                  <span className="min-w-0 flex-1 truncate font-display text-[14px] font-semibold">
                    {best.idol.stageName}
                  </span>
                  <span className={cn("tnum font-display text-xl font-bold", statTone(best.value))}>
                    {Math.round(best.value)}
                  </span>
                </a>
              )
          )}
        </div>
      )}

      {/* Action hub */}
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ActionTile
          href="#/table"
          title="Scouting table"
          desc="Sort and filter the full database, column by column."
        />
        <ActionTile
          href="#/binder"
          title="Photocard binder"
          desc="Browse every idol as a collectible 2:3 card."
        />
        <ActionTile
          href="#/add"
          title="Add an idol"
          desc="New scouting sheet with a live rating preview."
        />
        <ActionTile
          href="#/settings"
          title="Rating engine"
          desc="Tune attribute weights, role matrices and drift."
        />
      </div>
    </div>
  );
}

function HeroFan({
  cards,
}: {
  cards: { idol: Parameters<typeof PhotoCard>[0]["idol"]; ovr: number }[];
}) {
  if (cards.length === 1) {
    const only = cards[0];
    return (
      <div className="mx-auto w-full max-w-64 shrink-0 rotate-2 sm:w-80 sm:max-w-none sm:rotate-3 lg:mr-6">
        <div className="rounded-[17px] shadow-2xl shadow-ink/20">
          <PhotoCard idol={only.idol} ovr={only.ovr} href={`#/idol/${only.idol.id}`} />
        </div>
      </div>
    );
  }

  // Visual stacking order: cards[0] (highest) front-center, cards[1] left, cards[2] right.
  // Tighter cohesive fan aligned top-to-bottom with the hero headline and stats block.
  const slots = [
    {
      card: cards[1],
      cls: "z-10 -translate-x-[44%] translate-y-3 -rotate-[9deg] scale-[0.88] sm:-translate-x-[50%] sm:translate-y-4 sm:-rotate-[10deg] sm:scale-[0.9] xl:-translate-x-[56%] xl:translate-y-5 2xl:-translate-x-[58%] hover:z-30 hover:translate-y-0 hover:scale-95 hover:-translate-x-[50%] sm:hover:-translate-x-[62%] xl:hover:-translate-x-[72%] 2xl:hover:-translate-x-[74%] hover:-rotate-[5deg] focus-within:z-30 focus-within:translate-y-0 focus-within:scale-95 shadow-xl shadow-ink/15",
    },
    {
      card: cards[0],
      cls: "z-20 hover:z-30 hover:-translate-y-3 hover:scale-[1.015] focus-within:z-30 focus-within:-translate-y-3 shadow-2xl shadow-ink/25",
    },
    ...(cards[2]
      ? [
          {
            card: cards[2],
            cls: "z-0 translate-x-[44%] translate-y-3 rotate-[9deg] scale-[0.88] sm:translate-x-[50%] sm:translate-y-4 sm:rotate-[10deg] sm:scale-[0.9] xl:translate-x-[56%] xl:translate-y-5 2xl:translate-x-[58%] hover:z-30 hover:translate-y-0 hover:scale-95 hover:translate-x-[50%] sm:hover:translate-x-[62%] xl:hover:translate-x-[72%] 2xl:hover:translate-x-[74%] hover:rotate-[5deg] focus-within:z-30 focus-within:translate-y-0 focus-within:scale-95 shadow-xl shadow-ink/15",
          },
        ]
      : []),
  ];

  return (
    <div className="relative mx-auto flex h-[240px] w-full max-w-[350px] shrink-0 items-start justify-center pt-1 sm:h-[340px] sm:max-w-[500px] lg:mx-0 lg:h-[395px] lg:max-w-[490px] xl:h-[420px] xl:max-w-[560px] 2xl:-mr-8 2xl:h-[430px] 2xl:max-w-[600px]">
      {slots.map(({ card, cls }) => (
        <div
          key={card.idol.id}
          className={cn(
            "absolute w-[136px] origin-bottom rounded-[17px] transition-all duration-300 ease-out sm:w-[195px] lg:w-[215px] xl:w-[240px] 2xl:w-[255px]",
            cls
          )}
        >
          <PhotoCard idol={card.idol} ovr={card.ovr} href={`#/idol/${card.idol.id}`} />
        </div>
      ))}
    </div>
  );
}

function SpotlightRow({
  heading,
  href,
  portrait,
  name,
  sub,
  metric,
  first = false,
}: {
  heading: string;
  href: string;
  portrait: React.ReactNode;
  name: string;
  sub: string;
  metric: React.ReactNode;
  first?: boolean;
}) {
  return (
    <a
      href={href}
      className={`group flex items-center gap-4 py-3.5 ${first ? "" : "border-t border-line/70"}`}
    >
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">{portrait}</div>
      <div className="min-w-0">
        <p className="text-[12px] uppercase tracking-widest text-mist">{heading}</p>
        <p className="mt-0.5 truncate font-display text-[16px] font-bold">{name}</p>
        <p className="truncate text-[13px] text-mist">{sub}</p>
      </div>
      <div className="ml-auto shrink-0">{metric}</div>
    </a>
  );
}

function ActionTile({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <a
      href={href}
      className="rounded-2xl border border-line bg-paper p-5 transition-colors hover:border-ink/30"
    >
      <p className="font-display text-[15px] font-semibold">{title}</p>
      <p className="mt-2 text-[13px] leading-relaxed text-mist">{desc}</p>
    </a>
  );
}
