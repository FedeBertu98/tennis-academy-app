import { Suspense } from "react";
import Link from "next/link";
import { Loading } from "@/components/lang";
import { requireRole } from "@/lib/auth";
import { addDays, formatDay, formatDeadline, isISODate, todayISO } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { MAX_WEEKS, WEEKDAYS, dayOf, mondayOf, weeksFrom, type Program } from "@/lib/program";
import { createClient } from "@/lib/supabase/server";
import { nextTrainingDay } from "@/lib/training-days";
import { SLOTS, type Slot } from "@/lib/types";
import { ProgramEditor } from "./program-editor";

export default function ProgrammaPage({ searchParams }: PageProps<"/programma">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

const FIELDS = "week, goal, days, updated_at";

type DaySlots = { day: string; slots: Slot[] | null };

/** Programma di allenamento della settimana: lo legge lo staff, lo scrive solo l'admin. */
async function Content({ searchParams }: Pick<PageProps<"/programma">, "searchParams">) {
  const me = await requireRole("coach", "trainer", "admin");
  const [lang, sp] = await Promise.all([getLang(), searchParams]);
  const t = translator(lang);
  const isAdmin = me.role === "admin";
  const supabase = await createClient();
  const today = todayISO();
  const thisWeek = mondayOf(today);
  const week = mondayOf(isISODate(sp.settimana) ? sp.settimana : await startDay());

  /** Oggi, oppure nel fine settimana il prossimo giorno di allenamento: si guarda già la settimana dopo. */
  async function startDay() {
    return dayOf(thisWeek, "6") <= today ? nextTrainingDay(supabase) : today;
  }

  const [current, before, later, training] = await Promise.all([
    supabase.from("training_programs").select(FIELDS).eq("week", week).maybeSingle<Program>(),
    isAdmin
      ? supabase.from("training_programs").select(FIELDS).lt("week", week).order("week", { ascending: false }).limit(1).maybeSingle<Program>()
      : null,
    isAdmin
      ? supabase.from("training_programs").select("week").gt("week", week).lte("week", weeksFrom(week, MAX_WEEKS)[MAX_WEEKS - 1]).order("week")
      : null,
    supabase.rpc("deadlines", { d_from: week, d_to: dayOf(week, "7") }),
  ]);
  if (current.error)
    return (
      <p className="card text-sm">
        {["PGRST205", "42P01"].includes(current.error.code)
          ? t("Sezione non ancora attiva: esegui 37-programma-allenamento.sql in Supabase.")
          : t("Errore nel caricamento: {error}", { error: current.error.message })}
      </p>
    );

  const program = current.data;
  const byDay = new Map(((training.data ?? []) as DaySlots[]).map((d) => [d.day, d.slots ?? []]));
  const slots = WEEKDAYS.map((d): [string, Slot[]] => [
    d,
    SLOTS.filter((s) => byDay.get(dayOf(week, d))?.includes(s) || program?.days[d]?.[s]),
  ]).filter(([, list]) => list.length > 0);
  const written = WEEKDAYS.filter((d) => program?.days[d]);
  const short = (day: string) => formatDay(day, lang, { weekday: undefined });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/programma?settimana=${addDays(week, -7)}`} className="btn-secondary" aria-label={t("Settimana precedente")}>←</Link>
        <div className="text-center">
          <h1 className="text-xl font-semibold">{t("Programma di allenamento")}</h1>
          <p className="text-sm text-stone-600">
            {t("Settimana dal {from} al {to}", { from: short(week), to: short(dayOf(week, "7")) })}
            {week === thisWeek && ` · ${t("questa settimana")}`}
          </p>
          {week !== thisWeek && (
            <Link href={`/programma?settimana=${thisWeek}`} className="text-sm underline">{t("Vai a questa settimana")}</Link>
          )}
        </div>
        <Link href={`/programma?settimana=${addDays(week, 7)}`} className="btn-secondary" aria-label={t("Settimana successiva")}>→</Link>
      </div>

      {isAdmin ? (
        <ProgramEditor
          key={week}
          week={week}
          slots={slots}
          program={program}
          previous={before?.data ?? null}
          written={(later?.data ?? []).map((p) => p.week as string)}
        >
          {view()}
        </ProgramEditor>
      ) : (
        view()
      )}
    </div>
  );

  function view() {
    if (!program) return <p className="card text-center text-sm text-stone-600">{t("Nessun programma per questa settimana.")}</p>;
    return (
      <div className="space-y-4">
        {program.goal && (
          <section className="card border-l-4 border-l-gold-500">
            <h2 className="font-semibold">{t("Obiettivo della settimana")}</h2>
            <p className="mt-1 text-sm break-words whitespace-pre-wrap">{program.goal}</p>
          </section>
        )}
        {written.map((d) => {
          const day = dayOf(week, d);
          return (
            <section key={d} className={`card ${day === today ? "ring-2 ring-gold-500" : ""}`}>
              <h2 className="text-lg font-semibold">
                <span className="inline-block first-letter:uppercase">{formatDay(day, lang)}</span>
                {day === today && <span className="ml-2 rounded bg-gold-100 px-1.5 py-0.5 text-xs">{t("oggi")}</span>}
              </h2>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {SLOTS.filter((s) => program.days[d][s]).map((s) => (
                  <div key={s}>
                    <h3 className="text-sm font-semibold text-gold-700">{t(s === "mattina" ? "Mattina" : "Pomeriggio")}</h3>
                    <p className="text-sm break-words whitespace-pre-wrap">{program.days[d][s]}</p>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        <p className="text-xs text-stone-500">{t("Aggiornato {when}", { when: formatDeadline(program.updated_at, lang) })}</p>
      </div>
    );
  }
}
