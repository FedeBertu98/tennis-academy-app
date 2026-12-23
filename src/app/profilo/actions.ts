"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { parseProfileForm } from "@/lib/profile-form";

export type ProfileState = { error?: string; ok?: boolean };

export async function updateProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t("Sessione scaduta, accedi di nuovo") };

  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  const parsed = parseProfileForm(formData, me?.role === "athlete");
  if ("error" in parsed) return { error: t(parsed.error) };

  const { error } = await supabase.from("profiles").update(parsed.values).eq("id", user.id);
  if (error) return { error: t("Salvataggio non riuscito: {error}", { error: error.message }) };

  revalidatePath("/", "layout");
  return { ok: true };
}

export type PasswordState = { error?: string; ok?: boolean };

export async function changePassword(_: PasswordState, formData: FormData): Promise<PasswordState> {
  const t = await getT();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: t("La password deve avere almeno 8 caratteri.") };
  if (password !== confirm) return { error: t("Le due password non coincidono.") };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/different from the old/i.test(error.message)) return { error: t("La nuova password deve essere diversa da quella attuale.") };
    return { error: t("Cambio password non riuscito: {error}", { error: error.message }) };
  }
  return { ok: true };
}
