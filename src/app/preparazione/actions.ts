"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { isISODate } from "@/lib/dates";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { SLOTS, type Slot } from "@/lib/types";

type Failed = { error: string };

const cleanTypes = (types: string[]) => [...new Set(types.map((x) => String(x).trim()).filter(Boolean))];
const cleanNote = (note: string) => String(note ?? "").trim().slice(0, 300) || null;

/** Segna presenti gli atleti scelti; permessi e giorno li controlla il database. */
export async function markPresent(input: {
  day: string;
  slot: Slot;
  athletes: string[];
  types: string[];
  note: string;
  negative: boolean;
}): Promise<{ added: number } | Failed> {
  const t = await getT();
  await requireRole("trainer", "admin");
  if (!isISODate(input.day) || !SLOTS.includes(input.slot)) return { error: t("Dati non validi") };
  const types = cleanTypes(input.types);
  if (!types.length) return { error: t("Scegli almeno un tipo di allenamento.") };
  if (!input.athletes.length) return { error: t("Scegli almeno un atleta.") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mark_fitness", {
    p_day: input.day,
    p_slot: input.slot,
    p_athletes: input.athletes,
    p_types: types,
    p_note: cleanNote(input.note),
    p_negative: input.negative === true,
  });
  if (error) return { error: translateKnown(t, error.message) };
  revalidatePath("/preparazione");
  return { added: data as number };
}

export async function updateRecord(
  id: number,
  input: { types: string[]; note: string; negative: boolean },
): Promise<{ ok: true } | Failed> {
  const t = await getT();
  await requireRole("trainer", "admin");
  const types = cleanTypes(input.types);
  if (!types.length) return { error: t("Scegli almeno un tipo di allenamento.") };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("fitness_attendance")
    .update({ types, note: cleanNote(input.note), negative: input.negative === true }, { count: "exact" })
    .eq("id", id);
  if (error || !count) return { error: t("Operazione non riuscita, riprova") };
  revalidatePath("/preparazione");
  return { ok: true };
}

export async function removeRecord(id: number): Promise<{ ok: true } | Failed> {
  const t = await getT();
  await requireRole("trainer", "admin");
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_attendance").delete().eq("id", id);
  if (error) return { error: t("Operazione non riuscita, riprova") };
  revalidatePath("/preparazione");
  return { ok: true };
}

export async function addType(name: string): Promise<{ ok: true } | Failed> {
  const t = await getT();
  await requireRole("trainer", "admin");
  const clean = String(name ?? "").trim().slice(0, 40).trim();
  if (!clean) return { error: t("Dati non validi") };
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_types").insert({ name: clean });
  if (error) return { error: t(error.code === "23505" ? "Questo tipo c'è già." : "Operazione non riuscita, riprova") };
  revalidatePath("/preparazione");
  return { ok: true };
}

export async function removeType(name: string): Promise<{ ok: true } | Failed> {
  const t = await getT();
  await requireRole("trainer", "admin");
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_types").delete().eq("name", name);
  if (error) return { error: t("Operazione non riuscita, riprova") };
  revalidatePath("/preparazione");
  return { ok: true };
}
