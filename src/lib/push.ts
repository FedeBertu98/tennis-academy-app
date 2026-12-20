import "server-only";
import * as webpush from "web-push";
import type { createClient } from "./supabase/server";

type Supa = Awaited<ReturnType<typeof createClient>>;

function configured() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:noreply@example.com", pub, priv);
  return true;
}

/** Avvisa atleti e allenatori presenti nell'orario pubblicato di un giorno. */
export async function notifyPublished(supabase: Supa, day: string, title: string, body: string) {
  if (!configured()) return { sent: 0, skipped: "notifiche non configurate" as const };
  const { data: targets, error } = await supabase.rpc("push_targets", { d: day });
  if (error || !targets) return { sent: 0 };

  const payload = JSON.stringify({ title, body, url: `/orario?giorno=${day}` });
  let sent = 0;
  await Promise.all(
    (targets as { id: number; endpoint: string; p256dh: string; auth: string }[]).map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, {
          TTL: 60 * 60 * 24,
        });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // dispositivo non più valido: lo rimuoviamo
        if (code === 404 || code === 410) await supabase.from("push_subscriptions").delete().eq("id", t.id);
      }
    }),
  );
  return { sent };
}
