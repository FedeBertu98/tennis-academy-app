"use server";

import { adoptDeviceLang, getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

type Sub = { endpoint: string; keys?: { p256dh?: string; auth?: string } };

export async function savePushSubscription(sub: Sub) {
  const t = await getT();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth)
    return { error: t("Iscrizione non valida") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
  });
  if (error) return { error: t("Non è stato possibile attivare le notifiche") };
  // le notifiche seguono la lingua del profilo: se manca, vale quella scelta su questo dispositivo
  const { data: auth } = await supabase.auth.getClaims();
  if (auth) await adoptDeviceLang(supabase, auth.claims.sub);
  return { ok: true };
}

export async function removePushSubscription(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: true };
}
