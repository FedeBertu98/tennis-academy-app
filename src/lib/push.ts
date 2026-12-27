import "server-only";
import * as webpush from "web-push";
import { createECDH } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "./supabase/admin";
import { LANGS, translator, type Lang, type Translate } from "./i18n";

type Supa = SupabaseClient;
export type Target = { id: number; endpoint: string; p256dh: string; auth: string; /** numero sull'icona dell'app, vedi withBadges */ badge?: number };
export type Message = { title: string; body: string; url: string; /** per quanti secondi riprovare se il telefono è spento */ ttl?: number };
/** Compone la notifica nella lingua di chi la riceve. */
export type MessageFor = (t: Translate, lang: Lang) => Message;

export function configured() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return false;
  webpush.setVapidDetails(vapidSubject(), pub, priv);
  return true;
}

/**
 * Apple rifiuta (BadJwtToken) un "subject" non valido: deve essere una vera email
 * (mailto:nome@dominio.it) o un indirizzo https pubblico. Se quello impostato non va
 * bene, usiamo l'indirizzo dell'app.
 */
function vapidSubject() {
  const s = process.env.VAPID_SUBJECT?.trim().replace(/^mailto:\s+/i, "mailto:");
  if (s && /^mailto:[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s) && !/example\.(com|org)$/i.test(s)) return s;
  if (s && /^https:\/\/[^\s]+\.[a-z]{2,}/i.test(s) && !/localhost/i.test(s)) return s;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return `https://${host || "tennis-academy-app-nine.vercel.app"}`;
}

/** Controlla che la chiave privata corrisponda a quella pubblica (errore tipico di copia-incolla). */
export function vapidKeysMatch() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return false;
  try {
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(Buffer.from(priv, "base64url"));
    return ecdh.getPublicKey().toString("base64url") === pub.replace(/=+$/, "");
  } catch {
    return false;
  }
}

export function vapidInfo() {
  return { subject: vapidSubject(), chiavi_corrispondono: vapidKeysMatch() };
}

/** Avvisa atleti e allenatori presenti nell'orario pubblicato di un giorno, e tutti i preparatori fisici attivi. */
export async function notifyPublished(supabase: Supa, day: string, msg: MessageFor) {
  if (!configured()) return { sent: 0, skipped: "notifiche non configurate" as const };
  const { data: targets, error } = await supabase.rpc("push_targets", { d: day });
  if (error || !targets) return { sent: 0 };

  return sendLocalized(supabase, await withBadges(targets as (Target & { language?: Lang | null })[]), msg);
}

/**
 * Aggiunge a ogni dispositivo quante novità ha la persona, da scrivere sull'icona dell'app.
 * Va chiamata dopo aver salvato ciò di cui si avvisa. Senza il numero la notifica parte lo stesso.
 */
export async function withBadges<T extends Target>(targets: T[]): Promise<T[]> {
  const db = createAdminClient();
  if (!db || !targets.length) return targets;
  const { data, error } = await db.rpc("push_badges", { p_ids: targets.map((t) => t.id) });
  if (error) console.error("Numero sull'icona non calcolato", error);
  const badges = new Map(((data ?? []) as { id: number; badge: number }[]).map((r) => [r.id, r.badge]));
  return targets.map((t) => ({ ...t, badge: badges.get(t.id) }));
}

/** Come sendTo, ma ogni dispositivo riceve il messaggio nella sua lingua (italiano se non scelta). */
export async function sendLocalized(supabase: Supa, targets: (Target & { language?: Lang | null })[], msg: MessageFor) {
  const results = await Promise.all(
    LANGS.map((lang) =>
      sendTo(supabase, targets.filter((t) => (t.language ?? "it") === lang), msg(translator(lang), lang)),
    ),
  );
  return { sent: results.reduce((n, r) => n + r.sent, 0), errors: results.flatMap((r) => r.errors) };
}

/** Invia una notifica a un elenco di dispositivi; rimuove quelli non più validi. */
export async function sendTo(supabase: Supa, targets: Target[], msg: Message) {
  let sent = 0;
  const errors: string[] = [];
  await Promise.all(
    targets.map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify({ ...msg, badge: t.badge }), {
          TTL: msg.ttl ?? 60 * 60 * 6,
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
