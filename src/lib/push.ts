import "server-only";
import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

type Supa = SupabaseClient;
export type Target = { id: number; endpoint: string; p256dh: string; auth: string };

export function configured() {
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

  return sendTo(supabase, targets as Target[], { title, body, url: `/orario?giorno=${day}` });
}

/** Invia una notifica a un elenco di dispositivi; rimuove quelli non più validi. */
export async function sendTo(supabase: Supa, targets: Target[], msg: { title: string; body: string; url: string }) {
  const payload = JSON.stringify(msg);
  let sent = 0;
  const errors: string[] = [];
  await Promise.all(
    targets.map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, {
          TTL: 60 * 60 * 6,
        });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        errors.push(`${code ?? "?"}: ${String((e as { body?: string; message?: string }).body || (e as Error).message).slice(0, 150)}`);
        // dispositivo non più valido: lo rimuoviamo
        if (code === 404 || code === 410) await supabase.from("push_subscriptions").delete().eq("id", t.id);
      }
    }),
  );
  return { sent, errors };
}
