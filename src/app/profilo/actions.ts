"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseProfileForm } from "@/lib/profile-form";

export type ProfileState = { error?: string; ok?: boolean };

export async function updateProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sessione scaduta, accedi di nuovo." };

  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  const parsed = parseProfileForm(formData, me?.role === "athlete");
  if ("error" in parsed) return parsed;

  const { error } = await supabase.from("profiles").update(parsed.values).eq("id", user.id);
  if (error) return { error: "Salvataggio non riuscito: " + error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export type PasswordState = { error?: string; ok?: boolean };

export async function changePassword(_: PasswordState, formData: FormData): Promise<PasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "La password deve avere almeno 8 caratteri." };
  if (password !== confirm) return { error: "Le due password non coincidono." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/different from the old/i.test(error.message)) return { error: "La nuova password deve essere diversa da quella attuale." };
    return { error: "Cambio password non riuscito: " + error.message };
  }
  return { ok: true };
}
