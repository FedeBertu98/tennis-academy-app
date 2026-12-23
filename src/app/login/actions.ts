"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Translate } from "@/lib/i18n";
import { adoptDeviceLang, getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string; email?: string };

function translate(msg: string, t: Translate) {
  if (/invalid login credentials/i.test(msg)) return t("Email o password non corretti.");
  if (/email not confirmed/i.test(msg))
    return t("Devi prima confermare l'email: controlla la tua casella di posta.");
  if (/already registered/i.test(msg)) return t("Esiste già un account con questa email.");
  if (/password should be at least/i.test(msg))
    return t("La password deve avere almeno 6 caratteri.");
  if (/banned/i.test(msg)) return t("Il tuo account è stato disattivato. Contatta l'academy.");
  return msg;
}

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: translate(error.message, t), email };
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

  const h = await headers();
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { first_name, last_name },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) return { error: translate(error.message, t), email };
  if (data.session) redirect("/profilo?benvenuto=1");
  return {
    message:
      t("Ti abbiamo inviato un'email: clicca sul link per confermare l'account, poi accedi."),
    email,
  };
}
