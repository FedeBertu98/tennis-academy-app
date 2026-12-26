import type { SupabaseClient } from "@supabase/supabase-js";
import type { Key } from "./i18n";
import { SLOTS, type Slot } from "./types";
import { addDays, isISODate, todayISO } from "./dates";

/** Durata massima di uno stage, in giorni oltre il primo (la controlla anche il database). */
const STAGE_MAX_DAYS = 180;

/** Un atleta che resta solo dal giorno di arrivo a quello di partenza (migration 24). */
export type Stage = {
  from: string;
  to: string;
  /** fasce in cui si allena: mattina, pomeriggio o entrambe */
  slots: Slot[];
  /** ultimo giorno di accesso; null se l'admin ha riattivato l'account a mano */
  closes: string | null;
};

type Row = { id: string; stage_from: string; stage_to: string; stage_slots: Slot[]; stage_closes_on: string | null };

/**
 * Atleti in stage, passati o futuri. Se la migration 24 non è stata eseguita
 * la mappa è vuota, così l'app continua a funzionare.
 */
export async function loadStages(db: SupabaseClient, athleteId?: string): Promise<Map<string, Stage>> {
  let query = db
    .from("profiles")
    .select("id, stage_from, stage_to, stage_slots, stage_closes_on")
    .eq("role", "athlete")
    .not("stage_from", "is", null);
  if (athleteId) query = query.eq("id", athleteId);
  const { data } = await query.returns<Row[]>();
  return new Map((data ?? []).map((r) => [r.id, { from: r.stage_from, to: r.stage_to, slots: r.stage_slots, closes: r.stage_closes_on }]));
}

export function inStage(stage: Stage, day: string, slot: Slot) {
  return stage.from <= day && day <= stage.to && stage.slots.includes(slot);
}

/** Le fasce in parole, da usare in una frase. */
export function stageSlotsKey(slots: Slot[]): Key {
  return slots.length === 2 ? "mattina e pomeriggio" : slots[0];
}

/** Legge date e fasce dello stage da un form. */
export function parseStage(formData: FormData): { error: Key } | { from: string; to: string; slots: Slot[] } {
  const from = formData.get("stage_from");
  const to = formData.get("stage_to");
  if (!isISODate(from) || !isISODate(to)) return { error: "Inserisci le date di arrivo e partenza." };
  if (from > to) return { error: "La partenza deve essere dopo l'arrivo." };
  if (to < todayISO()) return { error: "La data di partenza è già passata." };
  if (to > addDays(from, STAGE_MAX_DAYS)) return { error: "Uno stage può durare al massimo sei mesi." };
  // "entrambe", "mattina" o "pomeriggio"
  const choice = formData.get("stage_slots");
  const slots = SLOTS.filter((s) => choice === "entrambe" || choice === s);
  if (!slots.length) return { error: "Scegli mattina, pomeriggio o entrambe." };
  return { from, to, slots };
}
