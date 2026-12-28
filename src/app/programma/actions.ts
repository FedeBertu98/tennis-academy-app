"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { formatDay, isISODate } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { inactiveIds } from "@/lib/inactive";
import { notifyUsers } from "@/lib/notify-users";
import { MAX_GOAL, MAX_TEXT, WEEKDAYS, cleanDays, dayOf, isWeekCount, mondayOf, weeksFrom, type ProgramDays } from "@/lib/program";
import { createClient } from "@/lib/supabase/server";

/**
 * Salva lo stesso programma per una o più settimane di fila, sostituendo quelli che ci sono già; se è tutto vuoto li
 * toglie. Nelle settimane dopo la prima restano fuori i giorni e le fasce senza allenamento (es. una festività).
 */
export async function saveProgram(input: {
  week: string;
  goal: string;
  days: ProgramDays;
  /** quante settimane, compresa la prima */
  repeat: number;
  notify: boolean;
}): Promise<{ error: string } | { ok: string }> {
  const t = await getT();
  const me = await requireRole("admin");
  const { week, repeat } = input;
  if (!isISODate(week) || mondayOf(week) !== week || !isWeekCount(repeat))
    return { error: t("Dati non validi") };
  const goal = String(input.goal ?? "").trim();
  const days = cleanDays(input.days);
  if (goal.length > MAX_GOAL || Object.values(days).some((d) => Object.values(d).some((x) => x.length > MAX_TEXT)))
    return { error: t("Il testo è troppo lungo.") };

  const supabase = await createClient();
  const empty = !goal && !Object.keys(days).length;
  const weeks = weeksFrom(week, repeat);
  const end = dayOf(weeks[repeat - 1], "7");
  let rows = empty ? [] : [{ week, goal, days }];
  if (!empty && repeat > 1) {
    const training = new Map<string, string[]>();
    // a blocchi: una risposta del database contiene al massimo 1000 righe, qui una per giorno
    for (let i = 1; i < repeat; i += 100) {
      const last = weeks[Math.min(i + 99, repeat - 1)];
      const { data, error } = await supabase.rpc("deadlines", { d_from: weeks[i], d_to: dayOf(last, "7") });
      if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
      for (const d of data as { day: string; slots: string[] | null }[]) training.set(d.day, d.slots ?? []);
    }
    for (const w of weeks.slice(1)) {
      if (!WEEKDAYS.some((d) => training.get(dayOf(w, d))?.length)) continue; // academy chiusa
      const texts = Object.entries(days).map(([d, bySlot]) => [
        d,
        Object.fromEntries(Object.entries(bySlot).filter(([slot]) => training.get(dayOf(w, d))?.includes(slot))),
      ]);
      rows.push({ week: w, goal, days: cleanDays(Object.fromEntries(texts)) });
    }
    rows = rows.filter((r) => r.goal || Object.keys(r.days).length);
  }
  const kept = new Set(rows.map((r) => r.week));
  const without = weeks.filter((w) => !kept.has(w));
  const saved = rows.length ? await supabase.from("training_programs").upsert(rows, { onConflict: "week" }) : null;
  let removed = null;
  if (!saved?.error && !rows.length)
    removed = await supabase.from("training_programs").delete().gte("week", week).lte("week", end);
  else if (!saved?.error && without.length)
    removed = await supabase.from("training_programs").delete().in("week", without);
  const error = saved?.error ?? removed?.error;
  if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
  revalidatePath("/programma");
  if (empty) return { ok: t("Programma tolto") };
  const ok = rows.length > 1 ? t("Programma salvato per {n} settimane", { n: rows.length }) : t("Programma salvato");
  if (!input.notify) return { ok };

  const [{ data: staff }, off] = await Promise.all([
    supabase.from("profiles").select("id").in("role", ["coach", "trainer"]),
    inactiveIds(supabase),
  ]);
  const ids = (staff ?? []).map((p) => p.id as string).filter((id) => id !== me.id && !off.has(id));
  const sent = await notifyUsers(ids, (t, lang) => ({
    title: `📋 ${t("Programma di allenamento")}`,
    body: t(repeat > 1 ? "Settimane dal {from} al {to}" : "Settimana dal {from} al {to}", {
      from: formatDay(week, lang, { weekday: undefined }),
      to: formatDay(end, lang, { weekday: undefined, year: repeat > 1 ? "numeric" : undefined }),
    }),
    url: `/programma?settimana=${week}`,
    ttl: 60 * 60 * 24 * 3,
  }));
  return { ok: `${ok}. ${t("Dispositivi avvisati: {n}", { n: sent })}` };
}
