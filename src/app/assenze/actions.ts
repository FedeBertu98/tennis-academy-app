"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { coachSessions, groupAbsences, periodText, type AbsencePeriod, type CoachAbsence } from "@/lib/coach-absences";
import { formatDay, isISODate, todayISO } from "@/lib/dates";
import { translateKnown, type Translate } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { REASON_MAX } from "@/lib/late-changes";
import { can } from "@/lib/permissions";
import { notifyManagers } from "@/lib/notify-users";
import { createClient } from "@/lib/supabase/server";
import { SLOTS, type Profile, type PublishedSnapshot } from "@/lib/types";
import type { AbsenceValues } from "./absence-fields";

/** Un allenamento già pubblicato in cui l'allenatore va sostituito. */
export type ToReplace = { day: string; court: string; start: string };
type Supa = Awaited<ReturnType<typeof createClient>>;

function refresh() {
  revalidatePath("/assenze");
  revalidatePath("/orario");
  revalidatePath("/admin/orario");
}

type Person = Pick<Profile, "id" | "role" | "first_name" | "last_name">;

/** Di chi è l'assenza: chi la segna, oppure un'altra persona dello staff. */
async function absentPerson(supabase: Supa, me: Person, id: string): Promise<Person> {
  if (id === me.id) return me;
  const { data } = await supabase.from("profiles").select("id, role, first_name, last_name").eq("id", id).maybeSingle<Person>();
  return data ?? me;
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

/** Controlla i dati scritti nel modulo di un'assenza. */
function checkValues(t: Translate, input: AbsenceValues): AbsenceValues | { error: string } {
  const slots = SLOTS.filter((s) => input.slots?.includes(s));
  const from = input.from;
  const to = input.to || from;
  if (!isISODate(from) || !isISODate(to) || !slots.length) return { error: t("Dati non validi") };
  if (to < from) return { error: t("L'ultimo giorno deve essere dopo il primo.") };
  const tournament = input.tournament === true;
  // per un torneo il nome è facoltativo
  const reason = String(input.reason ?? "").trim().slice(0, REASON_MAX) || (tournament ? "Torneo" : "");
  if (!reason) return { error: t("Scrivi il motivo.") };
  return { from, to, slots, reason, tournament };
}

/** Segna l'assenza di un allenatore o di un preparatore: la propria, oppure quella di chiunque per chi gestisce le assenze. */
export async function addCoachAbsence(
  input: AbsenceValues & { coachId: string },
): Promise<{ ok: true; toReplace: ToReplace[] } | { error: string }> {
  const t = await getT();
  const me = await requireRole("coach", "trainer", "admin");
  const checked = checkValues(t, input);
  if ("error" in checked) return checked;
  const { from, to, slots, reason, tournament } = checked;
  const coachId = can(me, "absences") ? input.coachId : me.id;

  const supabase = await createClient();
  const today = todayISO();
  // Permessi e termini li controlla il database. Solo l'admin segna anche giorni passati (migration 44).
  const { data, error } = await supabase.rpc(me.role === "admin" && from < today ? "add_past_absence" : "declare_coach_absence", {
    p_coach: coachId,
    p_from: from,
    p_to: to,
    p_slots: slots,
    p_reason: reason,
    p_tournament: tournament,
  });
  if (error) return { error: translateKnown(t, error.message) };
  const rows = (data ?? []) as Pick<CoachAbsence, "day" | "slot">[];
  // gli allenamenti già fatti non sono più da coprire
  const ahead = rows.filter((r) => r.day >= today);
  const toReplace = ahead.length ? await publishedSessions(supabase, coachId, ahead) : [];

  // se la segna un admin, gli altri non vengono avvisati
  if (me.role !== "admin") {
    const person = await absentPerson(supabase, me, coachId);
    const periods = groupAbsences(rows.map((r) => ({ ...r, coach_id: coachId, reason, tournament })));
    await notifyManagers("absences", me.id, (manager) => (t, lang) => ({
      title: `🚫 ${t(toReplace.length ? "Allenatore da sostituire" : person.role === "trainer" ? "Assenza di un preparatore fisico" : "Assenza di un allenatore")}`,
      body:
        `${person.first_name} ${person.last_name}: ${periods.map((p) => periodText(p, t, lang)).join("; ")}. ${t("Motivo")}: “${reason}”.` +
        (toReplace.length
          ? ` ${t("È nell'orario pubblicato: {where}.", {
              where:
                toReplace
                  .slice(0, 4)
                  .map((s) => `${formatDay(s.day, lang, { weekday: "short", month: "short" })} ${s.court} ${s.start}`)
                  .join(", ") + (toReplace.length > 4 ? "…" : ""),
            })}`
          : ""),
      url: toReplace.length && can(manager, "schedule") ? `/admin/orario?giorno=${toReplace[0].day}` : "/assenze",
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
  const coachId = can(me, "absences") ? p.coach_id : me.id;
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
  if (count && me.role !== "admin") {
    const person = await absentPerson(supabase, me, coachId);
    await notifyManagers("absences", me.id, () => (t, lang) => ({
      title: `✅ ${t(person.role === "trainer" ? "Preparatore fisico di nuovo disponibile" : "Allenatore di nuovo disponibile")}`,
      body: `${person.first_name} ${person.last_name}: ${periodText({ ...p, slots }, t, lang)}.`,
      url: "/assenze",
    }));
  }
  refresh();
  return { ok: true };
}

/** Corregge un'assenza passata di chiunque nello staff, oppure la toglie se `change` è null. Solo admin, senza notifiche. */
export async function editPastAbsence(old: AbsencePeriod, change: AbsenceValues | null): Promise<{ ok: true } | { error: string }> {
  const t = await getT();
  await requireRole("admin");
  const oldSlots = SLOTS.filter((s) => old.slots?.includes(s));
  if (!isISODate(old.from) || !isISODate(old.to) || !oldSlots.length) return { error: t("Dati non validi") };
  const checked = change && checkValues(t, change);
  if (checked && "error" in checked) return checked;

  const supabase = await createClient();
  // Permessi, giorni passati e sovrapposizioni li controlla il database
  const { error } = await supabase.rpc("edit_past_absence", {
    p_coach: old.coach_id,
    p_old_from: old.from,
    p_old_to: old.to,
    p_old_slots: oldSlots,
    p_old_reason: old.reason,
    p_old_tournament: old.tournament === true,
    ...(checked && {
      p_from: checked.from,
      p_to: checked.to,
      p_slots: checked.slots,
      p_reason: checked.reason,
      p_tournament: checked.tournament,
    }),
  });
  if (error) return { error: translateKnown(t, error.message) };
  refresh();
  return { ok: true };
}
