"use server";

import { headers } from "next/headers";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type ResetState = { error?: string; ok?: boolean };

export async function requestReset(_: ResetState, formData: FormData): Promise<ResetState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: t("Inserisci la tua email.") };
  const h = await headers();
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/nuova-password`,
  });
  if (error && /rate limit/i.test(error.message))
    return { error: t("Troppe richieste in poco tempo: riprova tra qualche minuto o chiedi allo staff.") };
  // Per sicurezza rispondiamo sempre allo stesso modo, anche se l'email non esiste
  return { ok: true };
}
