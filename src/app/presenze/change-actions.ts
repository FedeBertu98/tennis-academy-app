"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isISODate } from "@/lib/dates";
import { REASON_MAX, changeText, scheduledSessions } from "@/lib/late-changes";
import { notifyManagers, notifyUsers } from "@/lib/notify-users";
import { parsePreferences } from "@/lib/preferences";
import { loadSurfaces } from "@/lib/surfaces-server";
import { SLOTS, type Preferences, type PublishedSnapshot, type Slot } from "@/lib/types";

type Result = { ok: true } | { error: string };

/** Allenamenti già pubblicati dell'atleta in quella fascia. */
async function published(supabase: Awaited<ReturnType<typeof createClient>>, athleteId: string, day: string, slot: Slot) {
  const { data } = await supabase
    .from("training_days")
    .select("published_snapshot")
    .eq("day", day)
    .not("published_at", "is", null)
    .maybeSingle();
  return scheduledSessions(data?.published_snapshot as PublishedSnapshot | null | undefined, athleteId, slot);
}

/** Dopo la scadenza l'atleta comunica che non verrà: vale subito e lo staff viene avvisato. */
export async function declareAbsence(day: string, slot: Slot, reason: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: t("Dati non validi") };
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const text = String(reason ?? "").trim().slice(0, REASON_MAX);
  if (!text) return { error: t("Scrivi il motivo.") };

  // Termini e presenza li controlla il database
  const { error } = await supabase.rpc("declare_absence", { p_day: day, p_slot: slot, p_reason: text });
  if (error) return { error: translateKnown(t, error.message) };

  const sessions = await published(supabase, profile.id, day, slot);
  const name = `${profile.first_name} ${profile.last_name}`;
  const where = sessions.map((s) => `${s.court.name} ${s.start}`).join(", ");
  const coaches = [...new Set(sessions.flatMap((s) => s.coaches.map((c) => c.id)))];
  await Promise.all([
    notifyManagers("schedule", profile.id, () => (t, lang) => ({
      title: `🚫 ${t("Assenza comunicata")}`,
      body:
        t("{name} non ci sarà {day}, {slot}.", { name, day: formatDay(day, lang), slot: t(slot) }) +
        ` ${t("Motivo")}: “${text}”.` +
        (where ? ` ${t("È nell'orario pubblicato: {where}.", { where })}` : ""),
      url: `/admin?giorno=${day}`,
    })),
    notifyUsers(coaches, (t, lang) => ({
      title: `🚫 ${t("Assenza comunicata")}`,
      body: `${t("{name} non ci sarà {day}, {slot}.", { name, day: formatDay(day, lang), slot: t(slot) })} ${where}`,
      url: `/orario?giorno=${day}`,
    })),
  ]);
  revalidatePath("/presenze");
  return { ok: true };
}

/** Dopo la scadenza l'atleta chiede di cambiare una presenza già data: decide l'admin. */
export async function requestChange(
  day: string,
  slot: Slot,
  newSlot: Slot,
  prefs: Partial<Preferences>,
  reason: string,
): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !SLOTS.includes(slot) || !SLOTS.includes(newSlot)) return { error: t("Dati non validi") };
  const parsed = parsePreferences(prefs);
  if ("error" in parsed) return { error: t(parsed.error) };
  const text = String(reason ?? "").trim().slice(0, REASON_MAX);
  if (!text) return { error: t("Scrivi il motivo.") };
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const p = parsed.value;
  const { data: created, error } = await supabase.rpc("request_change", {
    p_day: day,
    p_slot: slot,
    p_new_slot: newSlot,
    p_surface: p.surface,
    p_time_pref: p.time_pref,
    p_time_from: p.time_from,
    p_time_to: p.time_to,
    p_note: p.note,
    p_reason: text,
  });
  if (error) return { error: translateKnown(t, error.message) };
  if (!created) return { error: t("Non hai cambiato nulla.") };

  const [sessions, { surfaces }] = await Promise.all([published(supabase, profile.id, day, slot), loadSurfaces(supabase)]);
  const where = sessions.map((s) => `${s.court.name} ${s.start}`).join(", ");
  await notifyManagers("schedule", profile.id, () => (t, lang) => ({
    title: `✏️ ${t("Richiesta di cambio")}`,
    body:
      `${profile.first_name} ${profile.last_name}, ${formatDay(day, lang)}, ${t(slot)}: ${changeText({ ...p, slot, new_slot: newSlot }, surfaces, t)}. ${t("Motivo")}: “${text}”.` +
      (where ? ` ${t("È nell'orario pubblicato: {where}.", { where })}` : ""),
    url: `/admin?giorno=${day}`,
  }));
  revalidatePath("/presenze");
  return { ok: true };
}

/** Ritira una richiesta di cambio che non ha ancora ricevuto risposta. */
export async function withdrawChange(id: number): Promise<Result> {
  const t = await getT();
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("change_requests")
    .delete({ count: "exact" })
    .match({ id, athlete_id: profile.id });
  revalidatePath("/presenze");
  if (error) return { error: t("Operazione non riuscita, riprova") };
  if (!count) return { error: t("Lo staff ha già risposto a questa richiesta.") };
  return { ok: true };
}
