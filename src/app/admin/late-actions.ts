"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { formatDay } from "@/lib/dates";
import { notifyUsers } from "@/lib/notify-users";
import type { Slot } from "@/lib/types";

export type LateState = { error?: string; ok?: string };

/** L'admin accetta o rifiuta una richiesta in ritardo; l'atleta riceve la risposta. */
export async function decideLateRequest(_: LateState, formData: FormData): Promise<LateState> {
  const t = await getT();
  const id = Number(formData.get("id"));
  const accept = formData.get("decision") === "accept";
  if (!Number.isInteger(id)) return { error: t("Richiesta non valida") };
  const supabase = await createClient();
  // La funzione nel database controlla che chi chiama sia admin
  const { data, error } = await supabase.rpc("decide_late_request", { p_id: id, p_accept: accept });
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
  if (error) return { error: translateKnown(t, error.message) };
  const r = (data as { athlete_id: string; day: string; slot: Slot }[] | null)?.[0];
  if (r)
    await notifyUsers([r.athlete_id], (t, lang) => ({
      title: accept ? `✅ ${t("Richiesta accettata")}` : t("Richiesta non accettata"),
      body: t(
        accept
          ? "Sei tra i disponibili di {day}, {slot}. Campo e orario li trovi nell'orario pubblicato."
          : "Non è stato possibile inserirti {day}, {slot}.",
        { day: formatDay(r.day, lang), slot: t(r.slot) },
      ),
      url: "/presenze",
    }));
  return { ok: t(accept ? "Richiesta accettata" : "Richiesta rifiutata") };
}

/** L'admin accetta o rifiuta un cambio di presenza; l'atleta riceve la risposta. */
export async function decideChangeRequest(_: LateState, formData: FormData): Promise<LateState> {
  const t = await getT();
  const id = Number(formData.get("id"));
  const accept = formData.get("decision") === "accept";
  if (!Number.isInteger(id)) return { error: t("Richiesta non valida") };
  const supabase = await createClient();
  // La funzione nel database controlla che chi chiama sia admin
  const { data, error } = await supabase.rpc("decide_change_request", { p_id: id, p_accept: accept });
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
  if (error) return { error: translateKnown(t, error.message) };
  const r = (data as { athlete_id: string; day: string; slot: Slot; new_slot: Slot }[] | null)?.[0];
  if (r)
    await notifyUsers([r.athlete_id], (t, lang) => ({
      title: accept ? `✅ ${t("Cambio accettato")}` : t("Cambio non accettato"),
      body: t(
        accept
          ? "La tua presenza di {day}, {slot}, è stata aggiornata."
          : "La tua presenza di {day}, {slot}, resta com'era.",
        { day: formatDay(r.day, lang), slot: t(accept ? r.new_slot : r.slot) },
      ),
      url: "/presenze",
    }));
  return { ok: t(accept ? "Cambio accettato" : "Cambio rifiutato") };
}

export type LateSettingsState = { ok?: string; error?: string } | null;

/** Fino a quanto tempo prima dell'allenamento si accettano richieste in ritardo. */
export async function saveLateSettings(_: LateSettingsState, formData: FormData): Promise<LateSettingsState> {
  const t = await getT();
  const enabled = formData.get("late_enabled") === "on";
  const total = Number(formData.get("late_hours") || 0) * 60 + Number(formData.get("late_minutes") || 0);
  if (enabled && (!Number.isInteger(total) || total < 0 || total > 2880))
    return { error: t("Scegli un anticipo tra 0 e 48 ore.") };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({ late_request_minutes: enabled ? total : null })
    .eq("id", 1)
    .select("late_request_minutes");
  if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
  if (!data?.length) return { error: t("Non salvato: permesso negato.") };
  revalidatePath("/admin/impostazioni");
  revalidatePath("/presenze");
  return { ok: t(enabled ? "Salvato" : "Richieste in ritardo disattivate") };
}
