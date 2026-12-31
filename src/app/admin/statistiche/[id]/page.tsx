import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayISO } from "@/lib/dates";
import { counted, countTypes, type FitnessSession } from "@/lib/fitness";
import { inactiveIds } from "@/lib/inactive";
import { levelDistance, type Partner } from "@/lib/partners";
import { rankingLabel } from "@/lib/ranking";
import { loadStages } from "@/lib/stage";
import { bucketOf, formatNumber, groupBy, parsePeriod, percent, type AthleteDay } from "@/lib/stats";
import { SLOTS, type Profile } from "@/lib/types";
import { NegativeBadge } from "@/app/preparazione/negative";
import { Bars, ChartCard, Explanation, Pair, PeriodPicker, StatsError, Tile, TileGroup, TypesCard } from "../parts";
import { NeverTogether, PartnersCard } from "./partners";

type Person = Pick<Profile, "id" | "role" | "first_name" | "last_name" | "ranking_fitp" | "ranking_int" | "utr" | "sex">;

export default function StatisticheAtletaPage({ params, searchParams }: PageProps<"/admin/statistiche/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Suspense fallback={<Loading />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ params, searchParams }: PageProps<"/admin/statistiche/[id]">) {
  const me = await requirePermission("stats");
  const lang = await getLang();
  const t = translator(lang);
  const { id } = await params;
  const period = parsePeriod(await searchParams);
  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, role, first_name, last_name, ranking_fitp, ranking_int, utr, sex")
    .returns<Person[]>();
  const people = new Map((profiles ?? []).map((p) => [p.id, p]));
  const athlete = people.get(id);
  if (!athlete) notFound();
  const args = { p_athlete: id, d_from: period.from, d_to: period.to };
  const [{ data, error }, prep, together, off, stages] = await Promise.all([
    supabase.rpc("athlete_attendance", args),
    supabase.rpc("athlete_fitness", args),
    supabase.rpc("athlete_partners", args),
    inactiveIds(supabase),
    loadStages(supabase),
  ]);

  const today = todayISO();
  const nameOf = (p: Person) => `${p.last_name} ${p.first_name}`.trim();
  const partners = !together.error ? (together.data as Partner[]) : null;
  const partnerRows = (partners ?? []).flatMap((x) => {
    const p = people.get(x.id);
    return p && x.sessions > 0 && x.last_day
      ? [{ id: x.id, name: nameOf(p), ranking: rankingLabel(p), sessions: x.sessions, lastDay: x.last_day }]
      : [];
  });
  const known = new Set(partners?.map((x) => x.id));
  // chi non c'è più (disattivato o a stage finito) non si può più mettere in campo insieme
  const never = [...people.values()]
    .filter((p) => p.id !== id && p.role === "athlete" && !known.has(p.id) && !off.has(p.id) && (stages.get(p.id)?.to ?? today) >= today)
    .flatMap((p) => {
      const distance = levelDistance(athlete, p);
      return distance === null ? [] : [{ id: p.id, name: nameOf(p), ranking: rankingLabel(p), distance }];
    })
    .sort((x, y) => x.distance - y.distance || x.name.localeCompare(y.name, "it"));

  const days = (data ?? []) as AthleteDay[];
  const present = days.filter((d) => d.slots.length > 0);
  const sessions = days.flatMap((d) => d.sessions);
  const hours = sessions.reduce((n, s) => n + s.minutes, 0) / 60;
  const fitness = !prep.error ? (prep.data as FitnessSession[]) : null;
  const valid = counted(fitness ?? []);

  const tennisByDay = new Map(days.map((d) => [d.day, d]));
  const fitnessByDay = groupBy(fitness ?? [], (s) => s.day);
  const allDays = [...new Set([...tennisByDay.keys(), ...fitnessByDay.keys()])].sort().reverse();
  const months = [...new Set(allDays.map((d) => bucketOf(d, "month")))].reverse();
  const monthLabel = (start: string) => formatDay(start, lang, { weekday: undefined, day: undefined, month: "short", year: "numeric" });
  const tennisMonths = groupBy(days, (d) => bucketOf(d.day, "month"));
  const fitnessMonths = groupBy(valid, (s) => bucketOf(s.day, "month"));
  const mostFitness = Math.max(0, ...[...fitnessMonths.values()].map((list) => list.length));
  const lastTile = (day: string | undefined) => (
    <Tile
      label={t("Ultima presenza")}
      value={day ? formatDay(day, lang, { weekday: undefined, month: "short" }) : "–"}
      note={day ? formatDay(day, lang, { day: undefined, month: undefined }) : t("nessuna nel periodo")}
    />
  );

  const similar = partners && <NeverTogether rows={never} query={period.query} t={t} />;

  return (
    <>
      <Link href={`/admin/statistiche?${period.query}`} className="text-sm text-brand-800 underline">
        ← <T k="Statistiche" />
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{athlete.last_name} {athlete.first_name}</h1>
        <p className="text-sm text-stone-600">
          {rankingLabel(athlete)}
          {me.role === "admin" && (
            <>
              {" · "}
              <Link href={`/admin/utenti/${id}`} className="underline">{t("Vai alla scheda utente")}</Link>
            </>
          )}
        </p>
      </div>
      <PeriodPicker period={period} path={`/admin/statistiche/${id}`} today={today} t={t} />

      {prep.error && <StatsError error={prep.error} file="fitness" t={t} />}
      {together.error && <StatsError error={together.error} file="partners" t={t} />}
      {error ? (
        <StatsError error={error} t={t} />
      ) : allDays.length === 0 ? (
        <>
          <p className="card text-sm text-stone-600">{t("Nessun giorno di allenamento in questo periodo.")}</p>
          {similar}
        </>
      ) : (
        <>
          <Pair>
            <TileGroup sport="tennis" alone={!fitness} t={t}>
              <Tile
                label={t("Frequenza")}
                value={days.length ? `${percent(present.length, days.length)}%` : "–"}
                note={t("giorni presenti: {n} su {tot}", { n: present.length, tot: days.length })}
              />
              <Tile
                label={t("Mattina e pomeriggio")}
                value={SLOTS.map((s) => present.filter((d) => d.slots.includes(s)).length).join(" · ")}
                note={t("giorni di presenza")}
              />
              <Tile
                label={t("In orario")}
                value={String(sessions.length)}
                note={t("allenamenti · ore: {h}", { h: formatNumber(hours, lang) })}
              />
              {lastTile(present[0]?.day)}
            </TileGroup>
            {fitness && (
              <TileGroup sport="fitness" t={t}>
                <Tile label={t("Presenze")} value={String(valid.length)} note={t("in tutto")} />
                <Tile
                  label={t("Mattina e pomeriggio")}
                  value={SLOTS.map((s) => valid.filter((x) => x.slot === s).length).join(" · ")}
                  note={t("presenze")}
                />
                <Tile label={t("Sessioni negative")} value={String(fitness.length - valid.length)} note={t("non contate nelle presenze")} />
                {lastTile(valid[0]?.day)}
              </TileGroup>
            )}
          </Pair>

          {months.length > 1 && (
            <Pair>
              <ChartCard sport="tennis" title={t("Frequenza mese per mese")} t={t}>
                <Bars
                  items={months.map((start) => {
                    const list = tennisMonths.get(start) ?? [];
                    const value = percent(list.filter((d) => d.slots.length > 0).length, list.length);
                    return { key: start, label: monthLabel(start), value, max: 100, text: list.length ? `${value}%` : "–" };
                  })}
                />
              </ChartCard>
              {fitness && (
                <ChartCard sport="fitness" title={t("Presenze mese per mese")} t={t}>
                  <Bars
                    items={months.map((start) => {
                      const value = fitnessMonths.get(start)?.length ?? 0;
                      return { key: start, label: monthLabel(start), value, max: mostFitness, text: String(value) };
                    })}
                    sport="fitness"
                  />
                </ChartCard>
              )}
            </Pair>
          )}

          {valid.length > 0 && <TypesCard types={countTypes(valid)} t={t} />}

          {partners && <PartnersCard rows={partnerRows} query={period.query} lang={lang} t={t} />}
          {similar}

          <section className="card">
            <h2 className="mb-2 font-semibold">{t("Giorno per giorno")}</h2>
            <ul className="divide-y divide-stone-100 text-sm">
              {allDays.map((day) => {
                const d = tennisByDay.get(day);
                return (
                  <li key={day} className="flex items-start justify-between gap-3 py-2">
                    <span className="shrink-0">{formatDay(day, lang, { weekday: "short", month: "short" })}</span>
                    <span className="min-w-0 space-y-1 text-right">
                      {d && (
                        <span className="block">
                          {d.slots.length > 0 ? (
                            <span className="font-medium">✓ {d.slots.map((s) => t(s)).join(" + ")}</span>
                          ) : (
                            <span className="text-stone-400">{t("nessuna presenza")}</span>
                          )}
                          {d.sessions.map((s) => (
                            <span key={`${s.start}${s.court}`} className="block text-xs text-stone-500">
                              {t("in orario {time}", { time: `${s.start}-${s.end}` })} · {s.court}
                            </span>
                          ))}
                        </span>
                      )}
                      {fitnessByDay.get(day)?.map((s) => (
                        <span key={s.slot} className="block text-xs">
                          <span className="font-medium">{t("Preparazione")}, {t(s.slot)}</span> {s.negative && <NegativeBadge />}
                          <span className="block text-stone-600">{s.types.join(", ")}</span>
                          {s.note && <span className="block break-words text-stone-500">{s.note}</span>}
                        </span>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
      <Explanation fitness={fitness !== null} t={t} />
    </>
  );
}
