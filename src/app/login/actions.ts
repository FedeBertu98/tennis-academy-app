"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authError } from "@/lib/auth-errors";
import { adoptDeviceLang, getT } from "@/lib/i18n/server";
import { siteOrigin } from "@/lib/origin";
import { welcomePath } from "@/lib/staff-requests";
import { createClient } from "@/lib/supabase/server";
import { isRequestableRole } from "@/lib/types";

export type AuthState = { error?: string; message?: string; email?: string; toConfirm?: boolean };

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getT();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authError(error, t), email, toConfirm: error.code === "email_not_confirmed" };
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
  const role = formData.get("role");
  if (!first_name || !last_name) return { error: t("Inserisci nome e cognome."), email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // allenatori e preparatori: il database li mette in attesa dell'approvazione (migration 20)
      data: { first_name, last_name, ...(isRequestableRole(role) && { requested_role: role }) },
      emailRedirectTo: `${await siteOrigin()}/auth/callback`,
    },
  });
  if (error) return { error: authError(error, t), email };
  // Email di un account già confermato: Supabase risponde come se fosse andata a buon fine, ma senza identità
  if (data.user?.identities?.length === 0)
    return { error: t("Esiste già un account con questa email: accedi, oppure usa Password dimenticata per scegliere una password."), email };
  if (data.session && data.user) redirect(await welcomePath(supabase, data.user.id));
  return {
    message: t(
      isRequestableRole(role)
        ? "Ti abbiamo inviato un'email: tocca il link per confermare l'account. Poi un amministratore dovrà approvare la richiesta."
        : "Ti abbiamo inviato un'email: tocca il link per confermare l'account.",
    ),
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
  return error ? { error: authError(error, t) } : { ok: true };
}
