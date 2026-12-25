"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { authError } from "@/lib/auth-errors";
import { isEmail } from "@/lib/email";
import { parseProfileForm } from "@/lib/profile-form";
import { ROLE_LABEL, type Role } from "@/lib/types";

const NO_KEY =
  "Manca la chiave segreta di Supabase (SUPABASE_SECRET_KEY) su Vercel: senza, non posso creare o eliminare account né impostare password.";

export async function changeRole(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "") as Role;
  if (!Object.hasOwn(ROLE_LABEL, role)) return;
  const supabase = await createClient();
  // La funzione nel database controlla che chi chiama sia admin
  await supabase.rpc("set_user_role", { target: id, new_role: role });
  revalidatePath("/admin/utenti", "layout");
}

export type AdminState = { error?: string; ok?: string };

/** L'admin modifica dati anagrafici e classifica di un utente. */
export async function adminUpdateProfile(
  _: { error?: string; ok?: boolean },
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  const t = await getT();
  await requireRole("admin");
  const id = String(formData.get("id") ?? "");
  const parsed = parseProfileForm(formData, false);
  if ("error" in parsed) return { error: t(parsed.error) };
  const supabase = await createClient();
  const { error, count } = await supabase.from("profiles").update(parsed.values, { count: "exact" }).eq("id", id);
  if (error || !count) return { error: error ? t("Salvataggio non riuscito: {error}", { error: error.message }) : t("Salvataggio non riuscito, riprova") };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function adminCreateUser(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "athlete") as Role;
  if (!isEmail(email)) return { error: t("Email non valida.") };
  if (password.length < 8) return { error: t("La password temporanea deve avere almeno 8 caratteri.") };
  if (!Object.hasOwn(ROLE_LABEL, role)) return { error: t("Ruolo non valido.") };
  const parsed = parseProfileForm(formData, false);
  if ("error" in parsed) return { error: t(parsed.error) };

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: parsed.values.first_name, last_name: parsed.values.last_name },
  });
  if (error || !data.user) {
    if (/already/i.test(error?.message ?? "")) return { error: t("Esiste già un account con questa email.") };
    return { error: t("Creazione non riuscita: {error}", { error: error?.message ?? "" }) };
  }
  // il profilo viene creato dal database; completiamo dati e ruolo con la sessione dell'admin
  const supabase = await createClient();
  const { error: pe } = await supabase.from("profiles").update(parsed.values).eq("id", data.user.id);
  if (pe) return { error: t("Account creato, ma dati non salvati: {error}", { error: pe.message }) };
  if (role !== "athlete") {
    const { error: re } = await supabase.rpc("set_user_role", { target: data.user.id, new_role: role });
    if (re) return { error: t("Account creato, ma ruolo non impostato: {error}", { error: re.message }) };
  }

  revalidatePath("/admin", "layout");
  return {
    ok: t("Account creato ✓ Comunica a {name}: email {email} e password temporanea {password} (potrà cambiarla dal Profilo).", {
      name: parsed.values.first_name,
      email,
      password,
    }),
  };
}

export async function adminSetPassword(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };
  const id = String(formData.get("id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: t("La password deve avere almeno 8 caratteri.") };
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: t("Non riuscito: {error}", { error: error.message }) };
  return { ok: t("Password impostata ✓ Comunicala all'utente: {password}", { password }) };
}

/** L'admin cambia l'email di accesso di un utente: vale subito, senza conferma. */
export async function adminSetEmail(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };
  const id = String(formData.get("id") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isEmail(email)) return { error: t("Email non valida.") };
  // Qui Supabase, con un'email già usata, risponde solo con un errore generico: controlliamo prima
  const { data: taken } = await admin.from("profiles").select("id").eq("email", email).neq("id", id).limit(1);
  if (taken?.length) return { error: t("Esiste già un account con questa email.") };
  // il database aggiorna anche l'email del profilo (migration 18)
  const { error } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
  if (error) return { error: authError(error, t) };
  revalidatePath("/", "layout");
  return { ok: t("Email cambiata ✓ Avvisa l'utente: da ora accede con {email} e la stessa password. Se non ne ha ancora una, la sceglie da Password dimenticata.", { email }) };
}

export async function adminDeleteUser(formData: FormData) {
  const me = await requireRole("admin");
  const admin = createAdminClient();
  const id = String(formData.get("id") ?? "");
  if (!admin || !id || id === me.id) return;
  await admin.auth.admin.deleteUser(id); // il profilo e le sue presenze vengono eliminati a cascata
  revalidatePath("/admin", "layout");
  redirect("/admin/utenti");
}

/** Attiva o disattiva un utente senza eliminarlo: da disattivato non può accedere. */
export async function setUserActive(formData: FormData) {
  const me = await requireRole("admin");
  const admin = createAdminClient();
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  if (!admin || !id || id === me.id) return;
  // blocca/sblocca l'accesso
  await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  await admin.from("profiles").update({ active }).eq("id", id);
  if (!active) await admin.from("push_subscriptions").delete().eq("user_id", id);
  revalidatePath("/admin", "layout");
}
