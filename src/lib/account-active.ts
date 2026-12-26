import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayISO } from "./dates";
import { loadStages } from "./stage";

/**
 * Attiva o disattiva un account senza eliminarlo: da disattivato non può accedere.
 * `admin` è il client con la chiave segreta. Restituisce false se non è riuscito.
 */
export async function setAccountActive(admin: SupabaseClient, id: string, active: boolean): Promise<boolean> {
  // blocca/sblocca l'accesso
  const { error: banError } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (banError) return false;
  const { error } = await admin.from("profiles").update({ active }).eq("id", id);
  if (error) return false;
  if (!active) await admin.from("push_subscriptions").delete().eq("user_id", id);
  return true;
}

/** Disattiva gli account stage il cui ultimo giorno di accesso è passato. Restituisce quanti ne ha chiusi. */
export async function closeExpiredStages(admin: SupabaseClient): Promise<number> {
  const today = todayISO();
  const expired = [...(await loadStages(admin))].filter(([, s]) => s.closes !== null && s.closes < today).map(([id]) => id);
  if (!expired.length) return 0;
  const { data } = await admin.from("profiles").select("id").in("id", expired).eq("active", true);
  let closed = 0;
  for (const { id } of data ?? []) if (await setAccountActive(admin, id as string, false)) closed++;
  return closed;
}
