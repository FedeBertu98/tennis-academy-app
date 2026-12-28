"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { formatDay, isISODate } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { inactiveIds } from "@/lib/inactive";
import { notifyUsers } from "@/lib/notify-users";
import { MAX_GOAL, MAX_TEXT, MAX_WEEKS, WEEKDAYS, cleanDays, dayOf, mondayOf, weeksFrom, type ProgramDays } from "@/lib/program";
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
  if (!isISODate(week) || mondayOf(week) !== week || !Number.isInteger(repeat) || repeat < 1 || repeat > MAX_WEEKS)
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
    const { data, error } = await supabase.rpc("deadlines", { d_from: weeks[1], d_to: end });
    if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
    const training = new Map((data as { day: string; slots: string[] | null }[]).map((d) => [d.day, d.slots ?? []]));
    for (const w of weeks.slice(1)) {
      if (!WEEKDAYS.some((d) => training.get(dayOf(w, d))?.length)) continue; // academy chiusa
      const kept = Object.entries(days).map(([d, texts]) => [
        d,
        Object.fromEntries(Object.entries(texts).filter(([slot]) => training.get(dayOf(w, d))?.includes(slot))),
      ]);
      rows.push({ week: w, goal, days: cleanDays(Object.fromEntries(kept)) });
    }
    rows = rows.filter((r) => r.goal || Object.keys(r.days).length);
  }
  const without = weeks.filter((w) => !rows.some((r) => r.week === w));
  const saved = rows.length ? await supabase.from("training_programs").upsert(rows, { onConflict: "week" }) : null;
  const removed =
    without.length && !saved?.error ? await supabase.from("training_programs").delete().in("week", without) : null;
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
      to: formatDay(end, lang, { weekday: undefined }),
    }),
    url: `/programma?settimana=${week}`,
    ttl: 60 * 60 * 24 * 3,
  }));
  return { ok: `${ok}. ${t("Dispositivi avvisati: {n}", { n: sent })}` };
}
