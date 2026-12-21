import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Id degli utenti disattivati. Se la colonna "active" non esiste ancora
 * (migration 07 non eseguita) restituisce un insieme vuoto, così l'app continua a funzionare.
 */
export async function inactiveIds(db: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await db.from("profiles").select("id").eq("active", false);
  if (error || !data) return new Set();
  return new Set(data.map((r) => r.id as string));
}
