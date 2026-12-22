"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isISODate } from "@/lib/dates";
import { LATE_MESSAGE_MAX } from "@/lib/late-requests";
import { notifyAdmins } from "@/lib/notify-users";
import { SLOTS, type Slot } from "@/lib/types";

type Result = { ok: true } | { error: string };

/** Dopo la scadenza l'atleta chiede allo staff di essere inserito. */
export async function sendLateRequest(day: string, slot: Slot, message: string): Promise<Result> {
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: "Dati non validi" };
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const text = String(message ?? "").trim().slice(0, LATE_MESSAGE_MAX) || null;

  // Scadenza passata, termine per le richieste e fasce del giorno li controlla il database
  const { error } = await supabase
    .from("late_requests")
    .insert({ athlete_id: profile.id, day, slot, message: text });
  if (error?.code === "23505") return { error: "Hai già inviato una richiesta per questa sessione." };
  if (error?.code === "42501") return { error: "Non è più possibile inviare richieste per questa sessione." };
  if (error) return { error: "Invio non riuscito, riprova" };

  await notifyAdmins({
    title: "🕐 Richiesta in ritardo",
    body: `${profile.first_name} ${profile.last_name} chiede di allenarsi ${formatDay(day)}, ${slot}.${text ? ` “${text}”` : ""}`,
    url: `/admin?giorno=${day}`,
  });
  revalidatePath("/presenze");
  return { ok: true };
}

/** Ritira una richiesta che non ha ancora ricevuto risposta. */
export async function withdrawLateRequest(id: number): Promise<Result> {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("late_requests")
    .delete({ count: "exact" })
    .match({ id, athlete_id: profile.id });
  revalidatePath("/presenze");
  if (error) return { error: "Operazione non riuscita, riprova" };
  if (!count) return { error: "Lo staff ha già risposto a questa richiesta." };
  return { ok: true };
}
