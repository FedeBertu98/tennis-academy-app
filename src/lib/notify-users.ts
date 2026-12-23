import "server-only";
import { createAdminClient } from "./supabase/admin";
import { languagesOf } from "./i18n/server";
import { configured, sendLocalized, type MessageFor, type Target } from "./push";

/**
 * Notifica push a utenti precisi. Legge i dispositivi con la chiave segreta, perché ognuno
 * vede solo i propri. Un problema con le notifiche non deve far fallire l'operazione
 * già salvata, quindi restituisce solo quanti dispositivi sono stati raggiunti.
 */
export async function notifyUsers(userIds: string[], msg: MessageFor): Promise<number> {
  try {
    const db = createAdminClient();
    if (!db || !userIds.length || !configured()) return 0;
    const [{ data }, languages] = await Promise.all([
      db.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").in("user_id", userIds),
      languagesOf(db, userIds),
    ]);
    const targets = ((data ?? []) as (Target & { user_id: string })[]).map((d) => ({ ...d, language: languages.get(d.user_id) }));
    const { sent } = await sendLocalized(db, targets, msg);
    return sent;
  } catch (e) {
    console.error("Notifica non inviata", e);
    return 0;
  }
}

/** Notifica push a tutti gli amministratori. */
export async function notifyAdmins(msg: MessageFor): Promise<number> {
  const db = createAdminClient();
  if (!db) return 0;
  const { data } = await db.from("profiles").select("id").eq("role", "admin");
  return notifyUsers((data ?? []).map((p) => p.id as string), msg);
}
