"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { FITP_RANKINGS } from "@/lib/ranking";
import { SURFACES, type RankingType, type Surface } from "@/lib/types";

export type ProfileState = { error?: string; ok?: boolean };

export async function updateProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const first_name = String(formData.get("first_name") ?? "").trim();
  const last_name = String(formData.get("last_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const birth_date = String(formData.get("birth_date") ?? "") || null;
  const ranking_type = String(formData.get("ranking_type") ?? "nc") as RankingType;
  let ranking_value: string | null = null;
  const preferred_surface = String(formData.get("preferred_surface") ?? "indifferente") as Surface;
  if (!SURFACES.includes(preferred_surface)) return { error: "Superficie non valida." };

  if (!first_name || !last_name) return { error: "Nome e cognome sono obbligatori." };
  if (!birth_date) return { error: "Inserisci la data di nascita." };
  if (!["fitp", "internazionale", "nc"].includes(ranking_type))
    return { error: "Tipo di classifica non valido." };

  if (ranking_type === "fitp") {
    ranking_value = String(formData.get("ranking_fitp") ?? "");
    if (!FITP_RANKINGS.includes(ranking_value)) return { error: "Scegli la tua classifica FITP." };
  } else if (ranking_type === "internazionale") {
    ranking_value = String(formData.get("ranking_int") ?? "").trim();
    if (!ranking_value)
      return { error: "Scrivi la tua classifica internazionale (es. ATP 450, WTA 300, ITF Junior 120)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sessione scaduta, accedi di nuovo." };

  const { error } = await supabase
    .from("profiles")
    .update({ first_name, last_name, phone, birth_date, ranking_type, ranking_value, preferred_surface })
    .eq("id", user.id);
  if (error) return { error: "Salvataggio non riuscito: " + error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}
