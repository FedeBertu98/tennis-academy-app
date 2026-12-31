import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { translator, type Key } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayISO } from "@/lib/dates";
import type { FitnessStats } from "@/lib/fitness";
import { inactiveIds } from "@/lib/inactive";
import { rankingLabel } from "@/lib/ranking";
import {
  average,
  bucketOf,
  formatNumber,
  groupBy,
  groupingFor,
  isoWeekday,
  parsePeriod,
  percent,
  type Grouping,
  type Stats,
} from "@/lib/stats";
import type { Profile } from "@/lib/types";
import { AthletesList, type AthleteRow } from "./athletes-list";
import { Bars, ChartCard, Columns, Explanation, Pair, PeriodPicker, StatsError, Tile, TileGroup, TypesCard } from "./parts";

const TREND_TITLE: Record<Grouping, Key> = {
  day: "Atleti presenti per giorno",
  week: "Atleti presenti al giorno, media per settimana",
  month: "Atleti presenti al giorno, media per mese",
};

export default function StatistichePage({ searchParams }: PageProps<"/admin/statistiche">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold"><T k="Statistiche" /></h1>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/admin/statistiche">, "searchParams">) {
  const me = await requirePermission("stats");
  const lang = await getLang();
  const t = translator(lang);
  const period = parsePeriod(await searchParams);
  const supabase = await createClient();

  // la preparazione la vede solo l'admin: i preparatori hanno il loro riepilogo, gli allenatori con il permesso no
  const isAdmin = me.role === "admin";
  const [{ data, error }, prep, { data: profiles }, off] = await Promise.all([
    supabase.rpc("attendance_stats", { d_from: period.from, d_to: period.to }),
    isAdmin ? supabase.rpc("fitness_stats", { d_from: period.from, d_to: period.to }) : null,
    supabase
      .from("profiles")
      .select("id, first_name, last_name, ranking_fitp, ranking_int, utr")
      .returns<Pick<Profile, "id" | "first_name" | "last_name" | "ranking_fitp" | "ranking_int" | "utr">[]>(),
    inactiveIds(supabase),
  ]);
  const picker = <PeriodPicker period={period} path="/admin/statistiche" today={todayISO()} t={t} />;
  if (error) return <>{picker}<StatsError error={error} t={t} /></>;

  const { days, athletes } = data as Stats;
  const fitness = prep && !prep.error ? (prep.data as FitnessStats) : null;
  const fitnessOf = new Map(fitness?.athletes.map((a) => [a.id, a]));
  const listed = new Set(athletes.map((a) => a.id));
  // chi ha fatto solo preparazione e non è più un atleta manca dalle statistiche del tennis
  const onlyFitness = (fitness?.athletes ?? [])
    .filter((a) => !listed.has(a.id))
    .map((a) => ({ id: a.id, days: 0, offered: 0, sessions: 0, minutes: 0 }));
  const num = (n: number) => formatNumber(n, lang);
  const people = new Map((profiles ?? []).map((p) => [p.id, p]));
  const rows: AthleteRow[] = [...athletes, ...onlyFitness]
    // chi è disattivato resta solo se nel periodo c'era
    .filter((a) => !off.has(a.id) || a.days > 0 || a.sessions > 0 || fitnessOf.has(a.id))
    .map((a) => {
      const p = people.get(a.id);
      return {
        id: a.id,
        name: p ? `${p.last_name} ${p.first_name}`.trim() : "",
        ranking: p ? rankingLabel(p) : "",
        inactive: off.has(a.id),
        days: a.days,
        offered: a.offered,
        rate: percent(a.days, a.offered),
        sessions: a.sessions,
        hours: num(a.minutes / 60),
        fitness: fitness ? { sessions: fitnessOf.get(a.id)?.sessions ?? 0, negative: fitnessOf.get(a.id)?.negative ?? 0 } : undefined,
      };
    });

  const prepError = prep?.error && <StatsError error={prep.error} fitness t={t} />;
  if (days.length === 0 && !fitness?.days.length)
    return (
      <>
        {picker}
        {prepError}
        <p className="card text-sm text-stone-600">{t("Nessuna presenza registrata in questo periodo.")}</p>
        <Explanation fitness={fitness !== null} t={t} />
      </>
    );

  const sum = (f: (a: Stats["athletes"][number]) => number) => athletes.reduce((n, a) => n + f(a), 0);
  // la media di chi è in orario conta solo i giorni con un orario pubblicato
  const published = days.filter((d) => d.scheduled > 0);
  const fitnessDays = fitness?.days ?? [];
  // gli stessi giorni per tennis e preparazione, così i due grafici si confrontano a colpo d'occhio
  const allDays = [...new Set([...days, ...fitnessDays].map((d) => d.day))].sort().map((day) => ({ day }));
  const grouping = groupingFor(allDays);
  const trendOf = (list: { day: string; athletes: number }[]) => {
    const groups = groupBy(list, (d) => bucketOf(d.day, grouping));
    return [...groupBy(allDays, (d) => bucketOf(d.day, grouping)).keys()].map((start) => {
      const value = average((groups.get(start) ?? []).map((d) => d.athletes));
      const title =
        grouping === "day"
          ? formatDay(start, lang)
          : grouping === "week"
            ? t("settimana del {day}", { day: formatDay(start, lang, { weekday: undefined }) })
            : formatDay(start, lang, { weekday: undefined, day: undefined, year: "numeric" });
      const label =
        grouping === "month"
          ? formatDay(start, lang, { weekday: undefined, day: undefined, month: "short" })
          : formatDay(start, lang, { weekday: undefined, month: "numeric" });
      return { key: start, label, title, value, text: num(value) };
    });
  };
  const weekdaysOf = (list: { day: string; athletes: number }[]) => {
    const groups = groupBy(list, (d) => String(isoWeekday(d.day)));
    return [...groupBy(allDays, (d) => String(isoWeekday(d.day)))]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, [{ day }]]) => {
        const value = average((groups.get(key) ?? []).map((d) => d.athletes));
        return { key, label: formatDay(day, lang, { day: undefined, month: undefined }), value, text: num(value) };
      });
  };
  const sports = [
    { sport: "tennis" as const, trend: trendOf(days), weekdays: weekdaysOf(days) },
    ...(fitness ? [{ sport: "fitness" as const, trend: trendOf(fitnessDays), weekdays: weekdaysOf(fitnessDays) }] : []),
  ];
  // stessa scala nei due grafici
  const top = Math.max(...sports.flatMap((s) => s.trend.map((x) => x.value)));
  const busiest = Math.max(...sports.flatMap((s) => s.weekdays.map((x) => x.value)));
  const range = (list: { day: string }[]) => ({
    from: formatDay(list[0].day, lang, { weekday: undefined, year: "numeric" }),
    to: formatDay(list[list.length - 1].day, lang, { weekday: undefined, year: "numeric" }),
    n: list.length,
  });
  const tennisByDay = new Map(days.map((d) => [d.day, d]));
  const fitnessByDay = new Map(fitnessDays.map((d) => [d.day, d]));
  const came = (fitness?.athletes ?? []).filter((a) => a.sessions > 0);

  return (
    <>
      {picker}
      {prepError}

      <Pair>
        <TileGroup
          sport="tennis"
          alone={!fitness}
          note={days.length ? t("Dal {from} al {to}, giorni di allenamento: {n}", range(days)) : t("Nessuna presenza registrata in questo periodo.")}
          t={t}
        >
          <Tile
            label={t("Atleti al giorno")}
            value={num(average(days.map((d) => d.athletes)))}
            note={t("in media · massimo {n}", { n: Math.max(0, ...days.map((d) => d.athletes)) })}
          />
          <Tile
            label={t("Mattina e pomeriggio")}
            value={`${num(average(days.map((d) => d.morning)))} · ${num(average(days.map((d) => d.afternoon)))}`}
            note={t("atleti in media al giorno")}
          />
          <Tile
            label={t("Frequenza media")}
            value={`${percent(sum((a) => a.days), sum((a) => a.offered))}%`}
            note={t("giorni di presenza su giorni di allenamento")}
          />
          <Tile
            label={t("In orario")}
            value={num(average(published.map((d) => d.scheduled)))}
            note={t("atleti in media al giorno · ore assegnate in tutto: {h}", { h: num(sum((a) => a.minutes) / 60) })}
          />
        </TileGroup>
        {fitness && (
          <TileGroup
            sport="fitness"
            note={
              fitnessDays.length
                ? t("Dal {from} al {to}, giorni di preparazione: {n}", range(fitnessDays))
                : t("Nessuna presenza registrata in questo periodo.")
            }
            t={t}
          >
            <Tile
              label={t("Atleti al giorno")}
              value={num(average(fitnessDays.map((d) => d.athletes)))}
              note={t("in media · massimo {n}", { n: Math.max(0, ...fitnessDays.map((d) => d.athletes)) })}
            />
            <Tile
              label={t("Mattina e pomeriggio")}
              value={`${num(average(fitnessDays.map((d) => d.morning)))} · ${num(average(fitnessDays.map((d) => d.afternoon)))}`}
              note={t("atleti in media al giorno")}
            />
            <Tile
              label={t("Presenze")}
              value={num(came.reduce((n, a) => n + a.sessions, 0))}
              note={t("in tutto · atleti venuti: {n}", { n: came.length })}
            />
            <Tile
              label={t("Sessioni negative")}
              value={num(fitness.athletes.reduce((n, a) => n + a.negative, 0))}
              note={t("non contate nelle presenze")}
            />
          </TileGroup>
        )}
      </Pair>

      <Pair>
        {sports.map(({ sport, trend }) => (
          <ChartCard key={sport} sport={sport} title={t(TREND_TITLE[grouping])} t={t}>
            <Columns items={trend} label={t(TREND_TITLE[grouping])} max={top} sport={sport} />
          </ChartCard>
        ))}
      </Pair>

      <details className="card text-sm">
        <summary className="cursor-pointer text-stone-600">{t("Vedi i numeri giorno per giorno")}</summary>
        <div className="mt-2 max-h-96 overflow-auto">
          <table className="w-full text-right tabular-nums">
            <thead className="text-xs text-stone-500">
              <tr>
                <th className="py-1 text-left font-medium">{t("Giorno")}</th>
                <th className="px-1 font-medium">{t("Presenti")}</th>
                <th className="px-1 font-medium">{t("Mattina")}</th>
                <th className="px-1 font-medium">{t("Pomeriggio")}</th>
                <th className="pl-1 font-medium">{t("In orario")}</th>
                {fitness && <th className="pl-2 font-medium">{t("Prep.")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {[...allDays].reverse().map(({ day }) => {
                const d = tennisByDay.get(day);
                return (
                  <tr key={day}>
                    <td className="py-1 text-left">{formatDay(day, lang, { weekday: "short", month: "short" })}</td>
                    <td className="px-1 font-semibold">{d?.athletes ?? 0}</td>
                    <td className="px-1">{d?.morning ?? 0}</td>
                    <td className="px-1">{d?.afternoon ?? 0}</td>
                    <td className="pl-1">{d?.scheduled ?? 0}</td>
                    {fitness && <td className="pl-2 font-semibold">{fitnessByDay.get(day)?.athletes ?? 0}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>

      <Pair>
        {sports.map(({ sport, weekdays }) => (
          <ChartCard key={sport} sport={sport} title={t("Media per giorno della settimana")} t={t}>
            <Bars items={weekdays.map((w) => ({ ...w, max: busiest }))} sport={sport} />
          </ChartCard>
        ))}
      </Pair>

      {fitness && fitness.types.length > 0 && <TypesCard types={fitness.types} t={t} />}

      <AthletesList rows={rows} query={period.query} />
      <Explanation fitness={fitness !== null} t={t} />
    </>
  );
}
