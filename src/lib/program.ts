import { addDays } from "./dates";
import { SLOTS, type Slot } from "./types";

/** Testo per giorno (1 = lunedì … 7 = domenica) e fascia; ciò che manca non è stato scritto. */
export type ProgramDays = Record<string, Partial<Record<Slot, string>>>;

/** Programma di allenamento di una settimana (tabella training_programs, migration 37). */
export type Program = { group_id: number | null; week: string; goal: string; days: ProgramDays; updated_at: string };

/** Gruppo creato dall'admin, con i suoi programmi (migration 38). Senza gruppo (null) è il programma generale. */
export type ProgramGroup = { id: number; name: string };
export const MAX_GROUP_NAME = 40;

/** Indirizzo del programma di una settimana per un gruppo (null = generale). */
export function programHref(week: string, group: number | null) {
  return `/programma?settimana=${week}&gruppo=${group ?? "generale"}`;
}

export const WEEKDAYS = ["1", "2", "3", "4", "5", "6", "7"];
export const MAX_GOAL = 1000;
export const MAX_TEXT = 3000;

/** Lunedì della settimana di quel giorno. */
export function mondayOf(day: string) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay() || 7;
  return addDays(day, 1 - weekday);
}

/** Data di un giorno (1-7) della settimana che inizia quel lunedì. */
export function dayOf(week: string, weekday: string) {
  return addDays(week, Number(weekday) - 1);
}

/** Il lunedì di ogni settimana, per n settimane di fila a partire da quella indicata. */
export function weeksFrom(week: string, n: number) {
  return Array.from({ length: n }, (_, i) => addDays(week, i * 7));
}

/** Numero di settimane valido: intero, da 1 in su. Non c'è un massimo, ma le date devono restare a quattro cifre. */
export function isWeekCount(n: number) {
  return Number.isInteger(n) && n >= 1 && n <= 400_000;
}

/** Toglie spazi, fasce vuote e giorni vuoti. */
export function cleanDays(days: ProgramDays): ProgramDays {
  const out: ProgramDays = {};
  for (const d of WEEKDAYS)
    for (const s of SLOTS) {
      const text = String(days?.[d]?.[s] ?? "").trim();
      if (text) out[d] = { ...out[d], [s]: text };
    }
  return out;
}
