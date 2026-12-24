"use server";

import { getT } from "@/lib/i18n/server";
import { siteOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

export type ResetState = { error?: string; ok?: boolean };

export async function requestReset(_: ResetState, formData: FormData): Promise<ResetState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: t("Inserisci la tua email.") };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/nuova-password`,
  });
  if (error && /rate limit|for security purposes/i.test(error.message))
    return { error: t("Troppe richieste in poco tempo: riprova tra qualche minuto o chiedi allo staff.") };
  if (error) console.error("Email per la nuova password non inviata:", error.code, error.message);
  // Per sicurezza rispondiamo sempre allo stesso modo, anche se l'email non esiste
  return { ok: true };
}
