"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { coachSessions, groupAbsences, periodText, type AbsencePeriod, type CoachAbsence } from "@/lib/coach-absences";
import { formatDay, isISODate } from "@/lib/dates";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { REASON_MAX } from "@/lib/late-changes";
import { notifyAdmins } from "@/lib/notify-users";
import { createClient } from "@/lib/supabase/server";
import { SLOTS, type PublishedSnapshot, type Slot } from "@/lib/types";

/** Un allenamento già pubblicato in cui l'allenatore va sostituito. */
export type ToReplace = { day: string; court: string; start: string };
type Supa = Awaited<ReturnType<typeof createClient>>;

function refresh() {
  revalidatePath("/assenze");
  revalidatePath("/orario");
  revalidatePath("/admin/orario");
}

async function publishedSessions(supabase: Supa, coachId: string, rows: Pick<CoachAbsence, "day" | "slot">[]): Promise<ToReplace[]> {
  const days = rows.map((r) => r.day).sort();
  const { data } = await supabase
    .from("training_days")
    .select("day, published_snapshot")
    .not("published_at", "is", null)
    .gte("day", days[0])
    .lte("day", days[days.length - 1])
    .order("day")
    .returns<{ day: string; published_snapshot: PublishedSnapshot | null }[]>();
  return (data ?? []).flatMap((d) =>
    SLOTS.filter((slot) => rows.some((r) => r.day === d.day && r.slot === slot)).flatMap((slot) =>
      coachSessions(d.published_snapshot, coachId, slot).map((s) => ({ day: d.day, court: s.court.name, start: s.start })),
    ),
  );
}

/** Segna l'assenza di un allenatore o di un preparatore: la propria, oppure quella di chiunque se lo fa un admin. */
export async function addCoachAbsence(input: {
  coachId: string;
  from: string;
  to: string;
  slots: Slot[];
  reason: string;
  tournament: boolean;
}): Promise<{ ok: true; toReplace: ToReplace[] } | { error: string }> {
  const t = await getT();
  const me = await requireRole("coach", "trainer", "admin");
  const slots = SLOTS.filter((s) => input.slots?.includes(s));
  const to = input.to || input.from;
  if (!isISODate(input.from) || !isISODate(to) || !slots.length) return { error: t("Dati non validi") };
  if (to < input.from) return { error: t("L'ultimo giorno deve essere dopo il primo.") };
  const tournament = input.tournament === true;
  // per un torneo il nome è facoltativo
  const reason = String(input.reason ?? "").trim().slice(0, REASON_MAX) || (tournament ? "Torneo" : "");
  if (!reason) return { error: t("Scrivi il motivo.") };
  const coachId = me.role === "admin" ? input.coachId : me.id;

  const supabase = await createClient();
  // Permessi e termini li controlla il database
  const { data, error } = await supabase.rpc("declare_coach_absence", {
    p_coach: coachId,
    p_from: input.from,
    p_to: to,
    p_slots: slots,
    p_reason: reason,
    p_tournament: tournament,
  });
  if (error) return { error: translateKnown(t, error.message) };
  const rows = (data ?? []) as Pick<CoachAbsence, "day" | "slot">[];
  const toReplace = await publishedSessions(supabase, coachId, rows);

  // l'admin che la segna lo sa già
  if (me.role !== "admin") {
    const periods = groupAbsences(rows.map((r) => ({ ...r, coach_id: coachId, reason, tournament })));
    await notifyAdmins((t, lang) => ({
      title: `🚫 ${t(toReplace.length ? "Allenatore da sostituire" : me.role === "trainer" ? "Assenza di un preparatore fisico" : "Assenza di un allenatore")}`,
      body:
        `${me.first_name} ${me.last_name}: ${periods.map((p) => periodText(p, t, lang)).join("; ")}. ${t("Motivo")}: “${reason}”.` +
        (toReplace.length
          ? ` ${t("È nell'orario pubblicato: {where}.", {
              where:
                toReplace
                  .slice(0, 4)
                  .map((s) => `${formatDay(s.day, lang, { weekday: "short", month: "short" })} ${s.court} ${s.start}`)
                  .join(", ") + (toReplace.length > 4 ? "…" : ""),
            })}`
          : ""),
      url: toReplace.length ? `/admin/orario?giorno=${toReplace[0].day}` : "/assenze",
    }));
  }
  refresh();
  return { ok: true, toReplace };
}

/** Toglie un periodo di assenza: la persona torna disponibile. */
export async function removeCoachAbsence(p: AbsencePeriod): Promise<{ ok: true } | { error: string }> {
  const t = await getT();
  const me = await requireRole("coach", "trainer", "admin");
  const slots = SLOTS.filter((s) => p.slots?.includes(s));
  if (!isISODate(p.from) || !isISODate(p.to) || !slots.length) return { error: t("Dati non validi") };
  const coachId = me.role === "admin" ? p.coach_id : me.id;
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("coach_absences")
    .delete({ count: "exact" })
    .eq("coach_id", coachId)
    .eq("reason", p.reason)
    .in("slot", slots)
    .gte("day", p.from)
    .lte("day", p.to);
  if (error) return { error: t("Operazione non riuscita, riprova") };
  if (count && me.role !== "admin")
    await notifyAdmins((t, lang) => ({
      title: `✅ ${t(me.role === "trainer" ? "Preparatore fisico di nuovo disponibile" : "Allenatore di nuovo disponibile")}`,
      body: `${me.first_name} ${me.last_name}: ${periodText({ ...p, slots }, t, lang)}.`,
      url: "/assenze",
    }));
  refresh();
  return { ok: true };
}
