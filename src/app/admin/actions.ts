"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isISODate, romeLocalToDate } from "@/lib/dates";
import { SLOTS, type Slot } from "@/lib/types";

/** Imposta (o rimuove, se vuoto) una scadenza personalizzata per un giorno. */
export async function setDayDeadline(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  const local = String(formData.get("deadline") ?? "");
  const reset = formData.get("reset") != null;
  if (!isISODate(day)) return;
  const supabase = await createClient();
  if (reset || !local) {
    await supabase.from("training_days").delete().eq("day", day);
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) {
    await supabase
      .from("training_days")
      .upsert({ day, deadline_at: romeLocalToDate(local).toISOString() }, { onConflict: "day" });
  }
  revalidatePath("/admin");
}

/** L'admin aggiunge un atleta a una sessione, anche dopo la scadenza. */
export async function adminAddAvailability(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  const slot = String(formData.get("slot") ?? "") as Slot;
  const athlete_id = String(formData.get("athlete_id") ?? "");
  if (!isISODate(day) || !SLOTS.includes(slot) || !athlete_id) return;
  const supabase = await createClient();
  await supabase
    .from("availability")
    .upsert({ athlete_id, day, slot }, { onConflict: "athlete_id,day,slot", ignoreDuplicates: true });
  revalidatePath("/admin");
}

export async function adminRemoveAvailability(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  const slot = String(formData.get("slot") ?? "") as Slot;
  const athlete_id = String(formData.get("athlete_id") ?? "");
  if (!isISODate(day) || !SLOTS.includes(slot) || !athlete_id) return;
  const supabase = await createClient();
  await supabase.from("availability").delete().match({ athlete_id, day, slot });
  revalidatePath("/admin");
}

export async function saveSettings(formData: FormData) {
  const deadline_time = String(formData.get("deadline_time") ?? "");
  const days_before = Number(formData.get("days_before"));
  if (!/^\d{2}:\d{2}$/.test(deadline_time) || !Number.isInteger(days_before) || days_before < 0 || days_before > 7)
    return;
  const supabase = await createClient();
  await supabase.from("settings").update({ deadline_time, days_before }).eq("id", 1);
  revalidatePath("/admin", "layout");
}

export async function saveScheduleSettings(formData: FormData) {
  const starts = String(formData.get("standard_starts") ?? "")
    .split(/[\s,;]+/)
    .map((t) => t.trim().replace(".", ":"))
    .filter(Boolean)
    .map((t) => (/^\d:\d{2}$/.test(t) ? `0${t}` : t));
  const minutes = Number(formData.get("session_minutes"));
  if (!starts.length || starts.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return;
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 300) return;
  const supabase = await createClient();
  await supabase
    .from("settings")
    .update({ standard_starts: [...new Set(starts)].sort(), session_minutes: minutes })
    .eq("id", 1);
  revalidatePath("/admin", "layout");
}
