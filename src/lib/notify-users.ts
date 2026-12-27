import "server-only";
import { createAdminClient } from "./supabase/admin";
import { languagesOf } from "./i18n/server";
import { can, type Permission } from "./permissions";
import { configured, sendLocalized, withBadges, type MessageFor, type Target } from "./push";
import type { Profile } from "./types";

/**
 * Notifica push a utenti precisi, a ognuno la sua. Legge i dispositivi con la chiave segreta, perché ognuno
 * vede solo i propri. Un problema con le notifiche non deve far fallire l'operazione
 * già salvata, quindi restituisce solo quanti dispositivi ha raggiunto per ogni utente
 * (chi non c'è non l'ha ricevuta).
 */
export async function notifyEach(userIds: string[], msgFor: (userId: string) => MessageFor): Promise<Map<string, number>> {
  const reached = new Map<string, number>();
  try {
    const db = createAdminClient();
    if (!db || !userIds.length || !configured()) return reached;
    const [{ data }, languages] = await Promise.all([
      db.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").in("user_id", userIds),
      languagesOf(db, userIds),
    ]);
    const devices = ((data ?? []) as (Target & { user_id: string })[]).map((d) => ({ ...d, language: languages.get(d.user_id) }));
    const targets = await withBadges(devices);
    await Promise.all(
      [...new Set(targets.map((d) => d.user_id))].map(async (id) => {
        const { sent } = await sendLocalized(db, targets.filter((d) => d.user_id === id), msgFor(id));
        if (sent) reached.set(id, sent);
      }),
    );
  } catch (e) {
    console.error("Notifica non inviata", e);
  }
  return reached;
}

/** La stessa notifica a più utenti; restituisce quanti dispositivi sono stati raggiunti. */
export async function notifyUsers(userIds: string[], msg: MessageFor): Promise<number> {
  const reached = await notifyEach(userIds, () => msg);
  return [...reached.values()].reduce((a, n) => a + n, 0);
}

/** Notifica push a tutti gli amministratori. */
export async function notifyAdmins(msg: MessageFor): Promise<number> {
  const db = createAdminClient();
  if (!db) return 0;
  const { data } = await db.from("profiles").select("id").eq("role", "admin");
  return notifyUsers((data ?? []).map((p) => p.id as string), msg);
}

type Manager = Pick<Profile, "id" | "role" | "permissions">;

/** Notifica push agli admin e a chi dello staff ha quel permesso, tranne chi ha fatto l'operazione. */
export async function notifyManagers(permission: Permission, except: string, msgFor: (person: Manager) => MessageFor): Promise<void> {
  const db = createAdminClient();
  if (!db) return;
  const { data } = await db
    .from("profiles")
    .select("id, role, permissions")
    .in("role", ["admin", "coach", "trainer"])
    .eq("active", true)
    .returns<Manager[]>();
  const people = new Map((data ?? []).filter((p) => p.id !== except && can(p, permission)).map((p) => [p.id, p]));
  await notifyEach([...people.keys()], (id) => msgFor(people.get(id)!));
}
