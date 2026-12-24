import { addDays, formatDay } from "./dates";
import type { Lang, Translate } from "./i18n";
import { SLOTS, slotOf, type PublishedSnapshot, type Slot } from "./types";

export type CoachAbsence = { coach_id: string; day: string; slot: Slot; reason: string };

/** Giorni consecutivi con le stesse fasce e lo stesso motivo: si mostrano e si tolgono insieme. */
export type AbsencePeriod = { coach_id: string; from: string; to: string; slots: Slot[]; reason: string };

export function groupAbsences(rows: CoachAbsence[]): AbsencePeriod[] {
  // prima le fasce dello stesso giorno, poi i giorni di fila
  const days = new Map<string, AbsencePeriod>();
  for (const r of rows) {
    const key = JSON.stringify([r.coach_id, r.day, r.reason]);
    const d = days.get(key) ?? { coach_id: r.coach_id, from: r.day, to: r.day, slots: [], reason: r.reason };
    d.slots = SLOTS.filter((s) => s === r.slot || d.slots.includes(s));
    days.set(key, d);
  }
  const periods: AbsencePeriod[] = [];
  const open = new Map<string, AbsencePeriod>();
  for (const d of [...days.values()].sort((a, b) => a.from.localeCompare(b.from))) {
    const key = JSON.stringify([d.coach_id, d.slots, d.reason]);
    const last = open.get(key);
    if (last && addDays(last.to, 1) === d.from) last.to = d.from;
    else {
      open.set(key, d);
      periods.push(d);
    }
  }
  return periods;
}

/** Es. "lun 4 gen – ven 8 gen, mattina" */
export function periodText(p: Pick<AbsencePeriod, "from" | "to" | "slots">, t: Translate, lang: Lang) {
  const day = (d: string) => formatDay(d, lang, { weekday: "short", month: "short" });
  const when = p.from === p.to ? day(p.from) : `${day(p.from)} – ${day(p.to)}`;
  return `${when}, ${p.slots.length === SLOTS.length ? t("tutto il giorno") : t(p.slots[0])}`;
}

/** Allenamenti dell'orario pubblicato assegnati all'allenatore in quella fascia. */
export function coachSessions(snapshot: PublishedSnapshot | null | undefined, coachId: string, slot: Slot) {
  return (snapshot?.sessions ?? []).filter(
    (s) => s.kind !== "blocked" && slotOf(s.start) === slot && s.coaches.some((c) => c.id === coachId),
  );
}
