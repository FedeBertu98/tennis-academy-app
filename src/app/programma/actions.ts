"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { formatDay, isISODate } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { inactiveIds } from "@/lib/inactive";
import { notifyUsers } from "@/lib/notify-users";
import { MAX_GOAL, MAX_TEXT, cleanDays, dayOf, mondayOf, type ProgramDays } from "@/lib/program";
import { createClient } from "@/lib/supabase/server";

/** Salva il programma di una settimana; se è tutto vuoto lo toglie. */
export async function saveProgram(input: {
  week: string;
  goal: string;
  days: ProgramDays;
  notify: boolean;
}): Promise<{ error: string } | { ok: string }> {
  const t = await getT();
  const me = await requireRole("admin");
  const { week } = input;
  if (!isISODate(week) || mondayOf(week) !== week) return { error: t("Dati non validi") };
  const goal = String(input.goal ?? "").trim();
  const days = cleanDays(input.days);
  if (goal.length > MAX_GOAL || Object.values(days).some((d) => Object.values(d).some((x) => x.length > MAX_TEXT)))
    return { error: t("Il testo è troppo lungo.") };

  const supabase = await createClient();
  const empty = !goal && !Object.keys(days).length;
  const { error } = empty
    ? await supabase.from("training_programs").delete().eq("week", week)
    : await supabase.from("training_programs").upsert({ week, goal, days }, { onConflict: "week" });
  if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
  revalidatePath("/programma");
  if (empty) return { ok: t("Programma tolto") };
  if (!input.notify) return { ok: t("Programma salvato") };

  const [{ data: staff }, off] = await Promise.all([
    supabase.from("profiles").select("id").in("role", ["coach", "trainer"]),
    inactiveIds(supabase),
  ]);
  const ids = (staff ?? []).map((p) => p.id as string).filter((id) => id !== me.id && !off.has(id));
  const sent = await notifyUsers(ids, (t, lang) => ({
    title: `📋 ${t("Programma di allenamento")}`,
    body: t("Settimana dal {from} al {to}", {
      from: formatDay(week, lang, { weekday: undefined }),
      to: formatDay(dayOf(week, "7"), lang, { weekday: undefined }),
    }),
    url: `/programma?settimana=${week}`,
    ttl: 60 * 60 * 24 * 3,
  }));
  return { ok: `${t("Programma salvato")}. ${t("Dispositivi avvisati: {n}", { n: sent })}` };
}
