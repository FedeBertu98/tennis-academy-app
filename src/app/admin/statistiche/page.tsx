import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { translator, type Key } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayISO } from "@/lib/dates";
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
import { Bars, Columns, Explanation, PeriodPicker, StatsError, Tile } from "./parts";

const TREND_TITLE: Record<Grouping, Key> = {
  day: "Atleti presenti per giorno",
  week: "Atleti presenti al giorno, media per settimana",
  month: "Atleti presenti al giorno, media per mese",
};

export default function StatistichePage({ searchParams }: PageProps<"/admin/statistiche">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold"><T k="Statistiche presenze" /></h1>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/admin/statistiche">, "searchParams">) {
  await requireRole("admin");
  const lang = await getLang();
  const t = translator(lang);
  const period = parsePeriod(await searchParams);
  const supabase = await createClient();

  const [{ data, error }, { data: profiles }, off] = await Promise.all([
    supabase.rpc("attendance_stats", { d_from: period.from, d_to: period.to }),
    supabase
      .from("profiles")
      .select("id, first_name, last_name, ranking_type, ranking_value")
      .returns<Pick<Profile, "id" | "first_name" | "last_name" | "ranking_type" | "ranking_value">[]>(),
    inactiveIds(supabase),
  ]);
  const picker = <PeriodPicker period={period} path="/admin/statistiche" today={todayISO()} t={t} />;
  if (error) return <>{picker}<StatsError error={error} t={t} /></>;

  const { days, athletes } = data as Stats;
  const num = (n: number) => formatNumber(n, lang);
  const people = new Map((profiles ?? []).map((p) => [p.id, p]));
  const rows: AthleteRow[] = athletes
    // chi è disattivato resta solo se nel periodo c'era
    .filter((a) => !off.has(a.id) || a.days > 0 || a.sessions > 0)
    .map((a) => {
      const p = people.get(a.id);
      return {
        id: a.id,
        name: p ? `${p.last_name} ${p.first_name}`.trim() : "",
        ranking: p ? rankingLabel(p.ranking_type, p.ranking_value) : "",
        inactive: off.has(a.id),
        days: a.days,
        offered: a.offered,
        rate: percent(a.days, a.offered),
        sessions: a.sessions,
        hours: num(a.minutes / 60),
      };
    });

  if (days.length === 0)
    return (
      <>
        {picker}
        <p className="card text-sm text-stone-600">{t("Nessuna presenza registrata in questo periodo.")}</p>
        <Explanation t={t} />
      </>
    );

  const sum = (f: (a: Stats["athletes"][number]) => number) => athletes.reduce((n, a) => n + f(a), 0);
  // la media di chi è in orario conta solo i giorni con un orario pubblicato
  const published = days.filter((d) => d.scheduled > 0);
  const grouping = groupingFor(days);
  const trend = [...groupBy(days, (d) => bucketOf(d.day, grouping))].map(([start, list]) => {
    const value = average(list.map((d) => d.athletes));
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
  const weekdays = [...groupBy(days, (d) => String(isoWeekday(d.day)))]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      const value = average(list.map((d) => d.athletes));
      return { key, label: formatDay(list[0].day, lang, { day: undefined, month: undefined }), value, text: num(value) };
    });
  const busiest = Math.max(...weekdays.map((w) => w.value));

  return (
    <>
      {picker}
      <p className="text-sm text-stone-600">
        {t("Dal {from} al {to}, giorni di allenamento: {n}", {
          from: formatDay(days[0].day, lang, { weekday: undefined, year: "numeric" }),
          to: formatDay(days[days.length - 1].day, lang, { weekday: undefined, year: "numeric" }),
          n: days.length,
        })}
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile
          label={t("Atleti al giorno")}
          value={num(average(days.map((d) => d.athletes)))}
          note={t("in media · massimo {n}", { n: Math.max(...days.map((d) => d.athletes)) })}
        />
        <Tile
          label={t("Frequenza media")}
          value={`${percent(sum((a) => a.days), sum((a) => a.offered))}%`}
          note={t("giorni di presenza su giorni di allenamento")}
        />
        <Tile
          label={t("Mattina e pomeriggio")}
          value={`${num(average(days.map((d) => d.morning)))} · ${num(average(days.map((d) => d.afternoon)))}`}
          note={t("atleti in media al giorno")}
        />
        <Tile
          label={t("In orario")}
          value={num(average(published.map((d) => d.scheduled)))}
          note={t("atleti in media al giorno · ore assegnate in tutto: {h}", { h: num(sum((a) => a.minutes) / 60) })}
        />
      </div>

      <section className="card">
        <h2 className="mb-4 font-semibold">{t(TREND_TITLE[grouping])}</h2>
        <Columns items={trend} label={t(TREND_TITLE[grouping])} />
        <details className="mt-3 text-sm">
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
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {[...days].reverse().map((d) => (
                  <tr key={d.day}>
                    <td className="py-1 text-left">{formatDay(d.day, lang, { weekday: "short", month: "short" })}</td>
                    <td className="px-1 font-semibold">{d.athletes}</td>
                    <td className="px-1">{d.morning}</td>
                    <td className="px-1">{d.afternoon}</td>
                    <td className="pl-1">{d.scheduled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">{t("Media per giorno della settimana")}</h2>
        <Bars items={weekdays.map((w) => ({ ...w, max: busiest }))} />
      </section>

      <AthletesList rows={rows} query={period.query} />
      <Explanation t={t} />
    </>
  );
}
