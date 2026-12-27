import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayISO } from "@/lib/dates";
import { rankingLabel } from "@/lib/ranking";
import { bucketOf, formatNumber, groupBy, parsePeriod, percent, type AthleteDay } from "@/lib/stats";
import { SLOTS, type Profile } from "@/lib/types";
import { Bars, Explanation, PeriodPicker, StatsError, Tile } from "../parts";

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
  const { data: athlete } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, ranking_fitp, ranking_int, utr")
    .eq("id", id)
    .maybeSingle<Pick<Profile, "id" | "first_name" | "last_name" | "ranking_fitp" | "ranking_int" | "utr">>();
  if (!athlete) notFound();
  const { data, error } = await supabase.rpc("athlete_attendance", {
    p_athlete: id,
    d_from: period.from,
    d_to: period.to,
  });

  const days = (data ?? []) as AthleteDay[];
  const present = days.filter((d) => d.slots.length > 0);
  const sessions = days.flatMap((d) => d.sessions);
  const hours = sessions.reduce((n, s) => n + s.minutes, 0) / 60;
  const months = [...groupBy(days, (d) => bucketOf(d.day, "month"))].reverse();
  const last = present[0]?.day;

  return (
    <>
      <Link href={`/admin/statistiche?${period.query}`} className="text-sm text-brand-800 underline">
        ← <T k="Statistiche presenze" />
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
      <PeriodPicker period={period} path={`/admin/statistiche/${id}`} today={todayISO()} t={t} />

      {error ? (
        <StatsError error={error} t={t} />
      ) : days.length === 0 ? (
        <p className="card text-sm text-stone-600">{t("Nessun giorno di allenamento in questo periodo.")}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile
              label={t("Frequenza")}
              value={`${percent(present.length, days.length)}%`}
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
            <Tile
              label={t("Ultima presenza")}
              value={last ? formatDay(last, lang, { weekday: undefined, month: "short" }) : "–"}
              note={last ? formatDay(last, lang, { day: undefined, month: undefined }) : t("nessuna nel periodo")}
            />
          </div>

          {months.length > 1 && (
            <section className="card">
              <h2 className="mb-3 font-semibold">{t("Frequenza mese per mese")}</h2>
              <Bars
                items={months.map(([start, list]) => {
                  const value = percent(list.filter((d) => d.slots.length > 0).length, list.length);
                  return {
                    key: start,
                    label: formatDay(start, lang, { weekday: undefined, day: undefined, month: "short", year: "numeric" }),
                    value,
                    max: 100,
                    text: `${value}%`,
                  };
                })}
              />
            </section>
          )}

          <section className="card">
            <h2 className="mb-2 font-semibold">{t("Giorno per giorno")}</h2>
            <ul className="divide-y divide-stone-100 text-sm">
              {days.map((d) => (
                <li key={d.day} className="flex items-start justify-between gap-3 py-2">
                  <span className="shrink-0">{formatDay(d.day, lang, { weekday: "short", month: "short" })}</span>
                  <span className="text-right">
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
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <Explanation t={t} />
    </>
  );
}
