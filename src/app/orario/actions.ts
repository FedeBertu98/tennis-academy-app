"use server";

import { revalidatePath } from "next/cache";
import { isISODate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/** L'orario di un giorno è stato aperto: non è più una novità, a meno che non sia cambiato dopo `until`. */
export async function markScheduleSeen(day: string, until: string) {
  if (!isISODate(day) || Number.isNaN(Date.parse(until))) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return;
  await supabase.from("schedule_news").delete().eq("user_id", auth.claims.sub).eq("day", day).lte("updated_at", until);
  revalidatePath("/", "layout"); // aggiorna il numero nel menu e sull'icona
}
