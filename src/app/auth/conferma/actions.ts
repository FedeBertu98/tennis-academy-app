"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adoptDeviceLang, getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { isLinkType } from "./link-type";

export type ConfirmState = { invalid?: boolean; error?: string };

export async function confirmLink(_: ConfirmState, formData: FormData): Promise<ConfirmState> {
  const token_hash = String(formData.get("token_hash") ?? "");
  const type = formData.get("type");
  if (!token_hash || !isLinkType(type)) return { invalid: true };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash, type });
  if (error) {
    // Problemi temporanei (rete, troppe richieste): il link è ancora buono, si può riprovare
    if (!error.status || error.status === 429 || error.status >= 500) {
      const t = await getT();
      return { error: t("Qualcosa non ha funzionato: riprova tra poco.") };
    }
    return { invalid: true };
  }
  if (data.user) await adoptDeviceLang(supabase, data.user.id);
  revalidatePath("/", "layout");
  redirect(type === "recovery" ? "/nuova-password" : "/profilo?benvenuto=1");
}
