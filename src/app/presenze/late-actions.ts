"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isISODate } from "@/lib/dates";
import { LATE_MESSAGE_MAX } from "@/lib/late-requests";
import { notifyManagers } from "@/lib/notify-users";
import { SLOTS, type Slot } from "@/lib/types";

type Result = { ok: true } | { error: string };

/** Dopo la scadenza l'atleta chiede allo staff di essere inserito. */
export async function sendLateRequest(day: string, slot: Slot, message: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: t("Dati non validi") };
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const text = String(message ?? "").trim().slice(0, LATE_MESSAGE_MAX);
  if (!text) return { error: t("Scrivi il motivo.") };

  // Scadenza passata, termine per le richieste e fasce del giorno li controlla il database
  const { error } = await supabase
    .from("late_requests")
    .insert({ athlete_id: profile.id, day, slot, message: text });
  if (error?.code === "23505") return { error: t("Hai già inviato una richiesta per questa sessione.") };
  if (error?.code === "42501") return { error: t("Non è più possibile inviare richieste per questa sessione.") };
  if (error) return { error: t("Invio non riuscito, riprova") };

  await notifyManagers("schedule", profile.id, () => (t, lang) => ({
    title: `🕐 ${t("Richiesta in ritardo")}`,
    body:
      t("{name} chiede di allenarsi {day}, {slot}.", {
        name: `${profile.first_name} ${profile.last_name}`,
        day: formatDay(day, lang),
        slot: t(slot),
      }) + ` ${t("Motivo")}: “${text}”.`,
    url: `/admin?giorno=${day}`,
  }));
  revalidatePath("/presenze");
  return { ok: true };
}

/** Ritira una richiesta che non ha ancora ricevuto risposta. */
export async function withdrawLateRequest(id: number): Promise<Result> {
  const t = await getT();
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("late_requests")
    .delete({ count: "exact" })
    .match({ id, athlete_id: profile.id });
  revalidatePath("/presenze");
  if (error) return { error: t("Operazione non riuscita, riprova") };
  if (!count) return { error: t("Lo staff ha già risposto a questa richiesta.") };
  return { ok: true };
}
