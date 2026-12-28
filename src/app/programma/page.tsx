import { Suspense } from "react";
import Link from "next/link";
import { Loading } from "@/components/lang";
import { requireRole } from "@/lib/auth";
import { addDays, formatDay, formatDeadline, isISODate, todayISO } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { WEEKDAYS, dayOf, mondayOf, programHref, type Program, type ProgramGroup } from "@/lib/program";
import { createClient } from "@/lib/supabase/server";
import { nextTrainingDay } from "@/lib/training-days";
import { SLOTS, type Slot } from "@/lib/types";
import { Groups } from "./groups";
import { ProgramEditor } from "./program-editor";

export default function ProgrammaPage({ searchParams }: PageProps<"/programma">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

const FIELDS = "group_id, week, goal, days, updated_at";

type DaySlots = { day: string; slots: Slot[] | null };

/** Programma di allenamento della settimana, generale o di un gruppo: lo legge lo staff, lo scrive solo l'admin. */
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

  const [groupsRes, current] = await Promise.all([
    supabase.from("program_groups").select("id, name").order("name").returns<ProgramGroup[]>(),
    supabase.from("training_programs").select(FIELDS).eq("week", week).returns<Program[]>(),
  ]);
  const failed = groupsRes.error ?? current.error;
  if (failed)
    return (
      <p className="card text-sm">
        {["PGRST205", "42P01", "42703"].includes(failed.code)
          ? t("Sezione non ancora attiva: esegui 38-gruppi-programma.sql in Supabase.")
          : t("Errore nel caricamento: {error}", { error: failed.message })}
      </p>
    );

  const programs = current.data ?? [];
  const has = (g: ProgramGroup | null) => programs.some((p) => p.group_id === (g?.id ?? null));
  // il generale per primo, poi i gruppi in ordine alfabetico
  const all: (ProgramGroup | null)[] = [null, ...(groupsRes.data ?? [])];
  const asked = all.find((g) => sp.gruppo === String(g?.id ?? "generale"));
  // senza una scelta si apre il primo che ha un programma in questa settimana
  const group = asked !== undefined ? asked : (all.find(has) ?? null);
  const groupId = group?.id ?? null;
  const program = programs.find((p) => p.group_id === groupId) ?? null;
  // allo staff bastano quelli con un programma; il generale da solo non ha bisogno di una scelta
  const shown = isAdmin ? all : all.filter((g) => g === group || has(g));
  const ofGroup = groupId === null ? "is" : "eq";

  const [before, later, training] = await Promise.all([
    isAdmin
      ? supabase.from("training_programs").select(FIELDS).filter("group_id", ofGroup, groupId).lt("week", week).order("week", { ascending: false }).limit(1).maybeSingle<Program>()
      : null,
    isAdmin
      ? supabase.from("training_programs").select("week").filter("group_id", ofGroup, groupId).gt("week", week).order("week")
      : null,
    supabase.rpc("deadlines", { d_from: week, d_to: dayOf(week, "7") }),
  ]);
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
        <Link href={programHref(addDays(week, -7), groupId)} className="btn-secondary" aria-label={t("Settimana precedente")}>←</Link>
        <div className="text-center">
          <h1 className="text-xl font-semibold">{t("Programma di allenamento")}</h1>
          <p className="text-sm text-stone-600">
            {t("Settimana dal {from} al {to}", { from: short(week), to: short(dayOf(week, "7")) })}
            {week === thisWeek && ` · ${t("questa settimana")}`}
          </p>
          {week !== thisWeek && (
            <Link href={programHref(thisWeek, groupId)} className="text-sm underline">{t("Vai a questa settimana")}</Link>
          )}
        </div>
        <Link href={programHref(addDays(week, 7), groupId)} className="btn-secondary" aria-label={t("Settimana successiva")}>→</Link>
      </div>

      {(isAdmin || shown.some((g) => g !== null)) && (
        <Groups
          key={`gruppi/${week}/${groupId}`}
          week={week}
          groups={shown}
          selected={group}
          written={programs.map((p) => p.group_id)}
          canEdit={isAdmin}
        />
      )}

      {isAdmin ? (
        <ProgramEditor
          key={`programma/${week}/${groupId}`}
          group={groupId}
          week={week}
          slots={slots}
          program={program}
          previous={before?.data ?? null}
          others={all.flatMap((g) => {
            const p = g === group ? undefined : programs.find((x) => x.group_id === (g?.id ?? null));
            return p ? [{ name: g?.name ?? t("Generale"), program: p }] : [];
          })}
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
