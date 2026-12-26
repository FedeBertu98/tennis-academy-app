import type { SupabaseClient } from "@supabase/supabase-js";
import type { Key } from "./i18n";
import { addDays, isISODate, todayISO } from "./dates";

/** Durata massima di uno stage, in giorni oltre il primo (la controlla anche il database). */
const STAGE_MAX_DAYS = 180;

/** Un atleta che resta solo dal giorno di arrivo a quello di partenza (migration 24). */
export type Stage = {
  from: string;
  to: string;
  /** ultimo giorno di accesso; null se l'admin ha riattivato l'account a mano */
  closes: string | null;
};

type Row = { id: string; stage_from: string; stage_to: string; stage_closes_on: string | null };

/**
 * Atleti in stage, passati o futuri. Se la migration 24 non è stata eseguita
 * la mappa è vuota, così l'app continua a funzionare.
 */
export async function loadStages(db: SupabaseClient, athleteId?: string): Promise<Map<string, Stage>> {
  let query = db
    .from("profiles")
    .select("id, stage_from, stage_to, stage_closes_on")
    .eq("role", "athlete")
    .not("stage_from", "is", null);
  if (athleteId) query = query.eq("id", athleteId);
  const { data } = await query.returns<Row[]>();
  return new Map((data ?? []).map((r) => [r.id, { from: r.stage_from, to: r.stage_to, closes: r.stage_closes_on }]));
}

export function inStage(stage: Stage, day: string) {
  return stage.from <= day && day <= stage.to;
}

/** Legge le date dello stage da un form. */
export function parseStageDates(formData: FormData): { error: Key } | { from: string; to: string } {
  const from = formData.get("stage_from");
  const to = formData.get("stage_to");
  if (!isISODate(from) || !isISODate(to)) return { error: "Inserisci le date di arrivo e partenza." };
  if (from > to) return { error: "La partenza deve essere dopo l'arrivo." };
  if (to < todayISO()) return { error: "La data di partenza è già passata." };
  if (to > addDays(from, STAGE_MAX_DAYS)) return { error: "Uno stage può durare al massimo sei mesi." };
  return { from, to };
}
