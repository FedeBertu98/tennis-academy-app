import "server-only";
import { createAdminClient } from "./supabase/admin";
import { configured, sendTo, type Target } from "./push";

type Message = { title: string; body: string; url: string };

/**
 * Notifica push a utenti precisi. Legge i dispositivi con la chiave segreta, perché ognuno
 * vede solo i propri. Un problema con le notifiche non deve far fallire l'operazione
 * già salvata, quindi restituisce solo quanti dispositivi sono stati raggiunti.
 */
export async function notifyUsers(userIds: string[], msg: Message): Promise<number> {
  try {
    const db = createAdminClient();
    if (!db || !userIds.length || !configured()) return 0;
    const { data } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", userIds);
    const { sent } = await sendTo(db, (data ?? []) as Target[], msg);
    return sent;
  } catch (e) {
    console.error("Notifica non inviata", e);
    return 0;
  }
}

/** Notifica push a tutti gli amministratori. */
export async function notifyAdmins(msg: Message): Promise<number> {
  const db = createAdminClient();
  if (!db) return 0;
  const { data } = await db.from("profiles").select("id").eq("role", "admin");
  return notifyUsers((data ?? []).map((p) => p.id as string), msg);
}
