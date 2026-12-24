"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Translate } from "@/lib/i18n";
import { adoptDeviceLang, getT } from "@/lib/i18n/server";
import { siteOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string; email?: string; toConfirm?: boolean };

function translate({ message: msg, code }: { message: string; code?: string }, t: Translate) {
  if (/invalid login credentials/i.test(msg)) return t("Email o password non corretti.");
  if (/email not confirmed/i.test(msg))
    return t("Devi prima confermare l'email: controlla la tua casella di posta.");
  if (/already registered/i.test(msg)) return t("Esiste già un account con questa email.");
  if (/password should be at least/i.test(msg))
    return t("La password deve avere almeno 6 caratteri.");
  if (/banned/i.test(msg)) return t("Il tuo account è stato disattivato. Contatta l'academy.");
  if (code === "over_email_send_rate_limit" || /rate limit|for security purposes/i.test(msg))
    return t("Troppe richieste in poco tempo: riprova tra qualche minuto o chiedi allo staff.");
  if (code === "email_address_not_authorized" || /error sending/i.test(msg)) {
    console.error("Invio email non riuscito:", code, msg);
    return t("In questo momento non riusciamo a inviare l'email: riprova più tardi o chiedi allo staff.");
  }
  return msg;
}

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: translate(error, t), email, toConfirm: error.code === "email_not_confirmed" };
  await adoptDeviceLang(supabase, data.user.id);
  revalidatePath("/", "layout"); // la lingua del profilo può essere diversa da quella della pagina di accesso
  redirect("/");
}

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const first_name = String(formData.get("first_name") ?? "").trim();
  const last_name = String(formData.get("last_name") ?? "").trim();
  if (!first_name || !last_name) return { error: t("Inserisci nome e cognome."), email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { first_name, last_name },
      emailRedirectTo: `${await siteOrigin()}/auth/callback`,
    },
  });
  if (error) return { error: translate(error, t), email };
  if (data.session) redirect("/profilo?benvenuto=1");
  return {
    message:
      t("Ti abbiamo inviato un'email: tocca il link per confermare l'account. Se eri già registrato non arriverà: accedi o usa Password dimenticata."),
    email,
    toConfirm: true,
  };
}

export type ResendState = { error?: string; ok?: boolean };

export async function resendConfirmation(_: ResendState, formData: FormData): Promise<ResendState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: t("Inserisci la tua email.") };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/callback` },
  });
  return error ? { error: translate(error, t) } : { ok: true };
}
