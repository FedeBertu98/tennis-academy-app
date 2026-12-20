"use server";

import { createClient } from "@/lib/supabase/server";

type Sub = { endpoint: string; keys?: { p256dh?: string; auth?: string } };

export async function savePushSubscription(sub: Sub) {
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth)
    return { error: "Iscrizione non valida" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
  });
  return error ? { error: "Non è stato possibile attivare le notifiche" } : { ok: true };
}

export async function removePushSubscription(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: true };
}
