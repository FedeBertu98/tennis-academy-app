"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/dates";
import { notifyUsers } from "@/lib/notify-users";

export type LateState = { error?: string; ok?: string };

/** L'admin accetta o rifiuta una richiesta in ritardo; l'atleta riceve la risposta. */
export async function decideLateRequest(_: LateState, formData: FormData): Promise<LateState> {
  const id = Number(formData.get("id"));
  const accept = formData.get("decision") === "accept";
  if (!Number.isInteger(id)) return { error: "Richiesta non valida" };
  const supabase = await createClient();
  // La funzione nel database controlla che chi chiama sia admin
  const { data, error } = await supabase.rpc("decide_late_request", { p_id: id, p_accept: accept });
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
  if (error) return { error: error.message };
  const r = (data as { athlete_id: string; day: string; slot: string }[] | null)?.[0];
  if (r)
    await notifyUsers([r.athlete_id], {
      title: accept ? "✅ Richiesta accettata" : "Richiesta non accettata",
      body: accept
        ? `Sei tra i disponibili di ${formatDay(r.day)}, ${r.slot}. Campo e orario li trovi nell'orario pubblicato.`
        : `Non è stato possibile inserirti ${formatDay(r.day)}, ${r.slot}.`,
      url: "/presenze",
    });
  return { ok: accept ? "Richiesta accettata" : "Richiesta rifiutata" };
}

export type LateSettingsState = { ok?: string; error?: string } | null;

/** Fino a quanto tempo prima dell'allenamento si accettano richieste in ritardo. */
export async function saveLateSettings(_: LateSettingsState, formData: FormData): Promise<LateSettingsState> {
  const enabled = formData.get("late_enabled") === "on";
  const total = Number(formData.get("late_hours") || 0) * 60 + Number(formData.get("late_minutes") || 0);
  if (enabled && (!Number.isInteger(total) || total < 0 || total > 2880))
    return { error: "Scegli un anticipo tra 0 e 48 ore." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({ late_request_minutes: enabled ? total : null })
    .eq("id", 1)
    .select("late_request_minutes");
  if (error) return { error: `Non salvato: ${error.message}` };
  if (!data?.length) return { error: "Non salvato: permesso negato." };
  revalidatePath("/admin/impostazioni");
  revalidatePath("/presenze");
  return { ok: enabled ? "Salvato" : "Richieste in ritardo disattivate" };
}
