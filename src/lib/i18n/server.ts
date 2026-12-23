import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../supabase/server";
import { LANG_COOKIE, isLang, translator, type Lang } from "./index";

async function cookieLang(): Promise<Lang | null> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(value) ? value : null;
}

/**
 * Lingua di chi guarda: quella scelta nel profilo, altrimenti quella scelta su questo
 * dispositivo (es. nella pagina di accesso), altrimenti italiano. Se la migration 09
 * non è stata eseguita la lettura dal profilo fallisce e vale il dispositivo.
 */
export const getLang = cache(async (): Promise<Lang> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (auth) {
    const { data } = await supabase.from("profiles").select("language").eq("id", auth.claims.sub).maybeSingle();
    if (isLang(data?.language)) return data.language;
  }
  return (await cookieLang()) ?? "it";
});

export async function getT() {
  return translator(await getLang());
}

/** Se l'utente non ha ancora una lingua nel profilo, salva quella scelta su questo dispositivo. */
export async function adoptDeviceLang(supabase: SupabaseClient, userId: string) {
  const lang = await cookieLang();
  if (lang) await supabase.from("profiles").update({ language: lang }).eq("id", userId).is("language", null);
}

/** Lingua scelta da ciascun utente (chi non ha scelto non compare). */
export async function languagesOf(db: SupabaseClient, userIds: string[]): Promise<Map<string, Lang>> {
  const { data } = await db.from("profiles").select("id, language").in("id", userIds);
  return new Map((data ?? []).filter((p) => isLang(p.language)).map((p) => [p.id as string, p.language as Lang]));
}
