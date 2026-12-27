"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { isISODate, romeLocalToDate } from "@/lib/dates";
import { GUEST_LEVEL_MAX, GUEST_NAME_MAX } from "@/lib/guests";
import { SLOTS, type Slot, type TimePref } from "@/lib/types";
import { parsePreferences } from "@/lib/preferences";
import { parseSlots, SLOT_SET_NAME_MAX, SLOT_SETS_MAX, type SlotSet } from "@/lib/slot-sets";
import { isPastDay } from "@/lib/training-days";

/** Imposta (o rimuove, se vuoto) una scadenza personalizzata per un giorno. */
export async function setDayDeadline(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  const local = String(formData.get("deadline") ?? "");
  const reset = formData.get("reset") != null;
  if (!isISODate(day) || isPastDay(day)) return;
  const supabase = await createClient();
  if (reset || !local) {
    // solo la scadenza: la riga contiene anche l'orario pubblicato e le fasce del giorno
    await supabase.from("training_days").update({ deadline_at: null }).eq("day", day);
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) {
    await supabase
      .from("training_days")
      .upsert({ day, deadline_at: romeLocalToDate(local).toISOString() }, { onConflict: "day" });
  }
  revalidatePath("/admin");
}

/** L'admin aggiunge un atleta (o ne modifica le preferenze), anche dopo la scadenza. */
export async function adminSaveAvailability(
  _: { error?: string; ok?: boolean },
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  const t = await getT();
  const day = String(formData.get("day") ?? "");
  const slot = String(formData.get("slot") ?? "") as Slot;
  const athlete_id = String(formData.get("athlete_id") ?? "");
  if (!isISODate(day) || !SLOTS.includes(slot) || !athlete_id) return { error: t("Scegli un atleta") };
  if (isPastDay(day)) return { error: t("Le giornate passate non sono modificabili") };
  const parsed = parsePreferences({
    surface: String(formData.get("surface") ?? "indifferente"),
    time_pref: String(formData.get("time_pref") ?? "nessuna") as TimePref,
    time_from: String(formData.get("time_from") ?? "") || null,
    time_to: String(formData.get("time_to") ?? "") || null,
    note: String(formData.get("note") ?? ""),
  });
  if ("error" in parsed) return { error: t(parsed.error) };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("availability")
    .select("id")
    .match({ athlete_id, day, slot })
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("availability").update(parsed.value).eq("id", existing.id)
    : await supabase.from("availability").insert({ athlete_id, day, slot, ...parsed.value });
  if (error) return { error: t("Salvataggio non riuscito: {error}", { error: error.message }) };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function adminRemoveAvailability(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  const slot = String(formData.get("slot") ?? "") as Slot;
  const athlete_id = String(formData.get("athlete_id") ?? "");
  if (!isISODate(day) || isPastDay(day) || !SLOTS.includes(slot) || !athlete_id) return;
  const supabase = await createClient();
  await supabase.from("availability").delete().match({ athlete_id, day, slot });
  revalidatePath("/admin");
}

/** Aggiunge ai disponibili chi viene per un solo allenamento, senza account. */
export async function addGuest(
  day: string,
  slot: Slot,
  name: string,
  level: string,
): Promise<{ ok: true } | { error: string }> {
  const t = await getT();
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: t("Dati non validi") };
  if (isPastDay(day)) return { error: t("Le giornate passate non sono modificabili") };
  const guest = name.trim().slice(0, GUEST_NAME_MAX).trim();
  if (!guest) return { error: t("Scrivi il nome dell'ospite") };
  const supabase = await createClient();
  const { error } = await supabase
    .from("guests")
    .insert({ day, slot, name: guest, level: level.trim().slice(0, GUEST_LEVEL_MAX).trim() || null });
  if (error) return { error: t("Salvataggio non riuscito: {error}", { error: error.message }) };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Toglie l'ospite dai disponibili e dalle sessioni in cui era inserito. */
export async function removeGuest(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  const id = Number(formData.get("guest_id"));
  if (!isISODate(day) || isPastDay(day) || !Number.isInteger(id)) return;
  const supabase = await createClient();
  await supabase.from("guests").delete().match({ id, day });
  revalidatePath("/admin", "layout");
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

export type SlotSetsState = { sets: SlotSet[] } | { error: string } | null;

/** Salva i gruppi di fasce standard, con il principale per primo. */
export async function saveSlotSets(
  rows: { id: string; name: string; text: string }[],
  mainId: string,
): Promise<SlotSetsState> {
  const t = await getT();
  if (!Array.isArray(rows) || !rows.length || rows.length > SLOT_SETS_MAX) return { error: t("Dati non validi") };
  const sets: SlotSet[] = [];
  for (const r of rows) {
    const id = String(r.id ?? "").slice(0, 40);
    const name = String(r.name ?? "").trim().slice(0, SLOT_SET_NAME_MAX);
    if (!id || sets.some((s) => s.id === id)) return { error: t("Dati non validi") };
    if (!name) return { error: t("Dai un nome a ogni gruppo di fasce") };
    if (sets.some((s) => s.name.toLowerCase() === name.toLowerCase()))
      return { error: t("Ci sono due gruppi con il nome {name}", { name }) };
    const slots = parseSlots(String(r.text ?? ""));
    if (!slots) return { error: t("Controlla le fasce di {name}: scrivile come 09:00-11:00, 14:00-15:30", { name }) };
    sets.push({ id, name, slots });
  }
  const main = sets.find((s) => s.id === mainId) ?? sets[0];
  const ordered = [main, ...sets.filter((s) => s !== main)];
  const supabase = await createClient();
  // standard_slots: gli orari del gruppo principale, usati dal database per i termini
  const { data, error } = await supabase
    .from("settings")
    .update({ slot_sets: ordered, standard_slots: main.slots })
    .eq("id", 1)
    .select("id");
  if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
  if (!data?.length) return { error: t("Non salvato: permesso negato.") };
  revalidatePath("/admin", "layout");
  return { sets: ordered };
}

const ALL_SLOTS = ["mattina", "pomeriggio"];

/** Fasce di allenamento per un giorno specifico (eccezione alla regola settimanale). */
export async function setDaySlots(formData: FormData) {
  const day = String(formData.get("day") ?? "");
  if (!isISODate(day) || isPastDay(day)) return;
  const supabase = await createClient();
  if (formData.get("reset") != null) {
    await supabase.from("training_days").update({ slots: null }).eq("day", day);
  } else {
    const slots = ALL_SLOTS.filter((s) => formData.get(s) === "on");
    await supabase.from("training_days").upsert({ day, slots }, { onConflict: "day" });
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
}

/** Regola settimanale: quali fasce ci sono in ogni giorno della settimana. */
export async function saveWeeklySlots(formData: FormData) {
  const weekly: Record<string, string[]> = {};
  for (let d = 1; d <= 7; d++) weekly[String(d)] = ALL_SLOTS.filter((s) => formData.get(`${d}-${s}`) === "on");
  const supabase = await createClient();
  await supabase.from("settings").update({ weekly_slots: weekly }).eq("id", 1);
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
}

export type ReminderState = { ok?: string; error?: string } | null;

export async function saveReminder(_prev: ReminderState, formData: FormData): Promise<ReminderState> {
  const t = await getT();
  const enabled = formData.get("enabled") === "on";
  const hours = Number(formData.get("hours") || 0);
  const mins = Number(formData.get("minutes") || 0);
  const total = Math.round(hours * 60 + mins);
  if (enabled && (!Number.isFinite(total) || total < 5 || total > 2880))
    return { error: t("Scegli un anticipo tra 5 minuti e 48 ore.") };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({
      reminder_minutes: enabled ? total : null,
      reminder_only_missing: formData.get("only_missing") === "on",
    })
    .eq("id", 1)
    .select("reminder_minutes");
  if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
  if (!data?.length) return { error: t("Non salvato: permesso negato.") };
  revalidatePath("/admin/impostazioni");
  if (!enabled) return { ok: t("Promemoria disattivato") };
  const h = Math.floor(total / 60);
  const m = total % 60;
  return { ok: t("Salvato: {time} prima della scadenza", { time: [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ") }) };
}
