"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { LANG_COOKIE, isLang, translator, type Lang } from "@/lib/i18n";

/** Colonna "language" assente: la migration 09 non è ancora stata eseguita. */
const NO_COLUMN = ["42703", "PGRST204"];

/** Salva la lingua sul dispositivo e, se collegati, nel profilo (vale anche per le notifiche). */
export async function setLanguage(lang: Lang): Promise<{ error?: string }> {
  if (!isLang(lang)) return {};
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { error } = await supabase.from("profiles").update({ language: lang }).eq("id", user.id);
    if (error && !NO_COLUMN.includes(error.code))
      return { error: translator(lang)("Salvataggio non riuscito, riprova") };
  }
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  return {};
}
