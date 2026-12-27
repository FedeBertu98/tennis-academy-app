import { addDays, formatDay } from "./dates";
import type { createClient } from "./supabase/server";
import type { Lang, Translate } from "./i18n";
import { SLOTS, slotOf, type PublishedSnapshot, type Slot } from "./types";

export type CoachAbsence = {
  coach_id: string;
  day: string;
  slot: Slot;
  reason: string;
  /** per torneo: si conta a parte (migration 30) */
  tournament?: boolean;
};

/** Chi manca in un giorno, per comporre l'orario: il motivo è null per chi non gestisce le assenze. */
export type StaffAbsence = Pick<CoachAbsence, "coach_id" | "day" | "slot"> & { reason: string | null };

/** Giorni consecutivi con le stesse fasce, lo stesso motivo e lo stesso tipo: si mostrano e si tolgono insieme. */
export type AbsencePeriod = { coach_id: string; from: string; to: string; slots: Slot[]; reason: string; tournament: boolean };

/** Assenze da oggi in poi oppure passate; con `personId` solo quelle di una persona. */
export async function loadCoachAbsences(
  supabase: Awaited<ReturnType<typeof createClient>>,
  when: "upcoming" | "past",
  today: string,
  personId?: string,
): Promise<CoachAbsence[] | null> {
  // più periodi lunghi possono superare le 1000 righe che Supabase restituisce al massimo
  const rows: CoachAbsence[] = [];
  for (let page = 0; ; page++) {
    let query = supabase.from("coach_absences").select("coach_id, day, slot, reason, tournament");
    query = when === "past" ? query.lt("day", today) : query.gte("day", today);
    if (personId) query = query.eq("coach_id", personId);
    const { data, error } = await query
      .order("day")
      .order("id")
      .range(page * 1000, page * 1000 + 999)
      .returns<CoachAbsence[]>();
    if (error) return null;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export function groupAbsences(rows: CoachAbsence[]): AbsencePeriod[] {
  // prima le fasce dello stesso giorno, poi i giorni di fila
  const days = new Map<string, AbsencePeriod>();
  for (const r of rows) {
    const tournament = Boolean(r.tournament);
    const key = JSON.stringify([r.coach_id, r.day, r.reason, tournament]);
    const d = days.get(key) ?? { coach_id: r.coach_id, from: r.day, to: r.day, slots: [], reason: r.reason, tournament };
    d.slots = SLOTS.filter((s) => s === r.slot || d.slots.includes(s));
    days.set(key, d);
  }
  const periods: AbsencePeriod[] = [];
  const open = new Map<string, AbsencePeriod>();
  for (const d of [...days.values()].sort((a, b) => a.from.localeCompare(b.from))) {
    const key = JSON.stringify([d.coach_id, d.slots, d.reason, d.tournament]);
    const last = open.get(key);
    if (last && addDays(last.to, 1) === d.from) last.to = d.from;
    else {
      open.set(key, d);
      periods.push(d);
    }
  }
  return periods;
}

/**
 * Giorni di assenza: solo quelli di allenamento, tranne per i tornei che contano sempre (anche nel weekend).
 * Una sola mattina o un solo pomeriggio vale mezza giornata.
 */
export function absenceDays(p: AbsencePeriod, isTraining: (day: string) => boolean) {
  let days = 0;
  for (let day = p.from; day <= p.to; day = addDays(day, 1)) if (p.tournament || isTraining(day)) days += p.slots.length / SLOTS.length;
  return days;
}

/** Es. "lun 4 gen – ven 8 gen, mattina"; con `year` anche l'anno, per le assenze passate. */
export function periodText(p: Pick<AbsencePeriod, "from" | "to" | "slots">, t: Translate, lang: Lang, year = false) {
  const day = (d: string) => formatDay(d, lang, { weekday: "short", month: "short", ...(year && { year: "numeric" }) });
  const when = p.from === p.to ? day(p.from) : `${day(p.from)} – ${day(p.to)}`;
  return `${when}, ${p.slots.length === SLOTS.length ? t("tutto il giorno") : t(p.slots[0])}`;
}

/** Allenamenti dell'orario pubblicato assegnati all'allenatore in quella fascia, tranne quelli annullati. */
export function coachSessions(snapshot: PublishedSnapshot | null | undefined, coachId: string, slot: Slot) {
  return (snapshot?.sessions ?? []).filter(
    (s) => s.kind !== "blocked" && !s.cancelled && slotOf(s.start) === slot && s.coaches.some((c) => c.id === coachId),
  );
}
