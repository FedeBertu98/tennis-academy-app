import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

type Result = { data: unknown; error: PostgrestError | null };

/**
 * Legge i profili compresi email, telefono e data di nascita: il proprio, oppure tutti per gli admin.
 * Queste colonne non si leggono da "profiles": passano dalla funzione full_profiles (migration 16).
 * Se la migration non è ancora stata eseguita usa la tabella, così l'app continua a funzionare.
 */
export async function fullProfiles<R extends Result>(db: SupabaseClient, read: (source: FullProfiles) => PromiseLike<R>) {
  const result = await read({ select: (columns) => db.rpc("full_profiles").select(columns) as unknown as Query });
  if (result.error?.code !== "PGRST202") return result;
  return read({ select: (columns) => db.from("profiles").select(columns) });
}

type Query = ReturnType<ReturnType<SupabaseClient["from"]>["select"]>;
type FullProfiles = { select: (columns: string) => Query };
