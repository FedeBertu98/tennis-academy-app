import type { SupabaseClient } from "@supabase/supabase-js";

/** Il database accetta da 1 a 50 (migration 43). */
export const WEEKLY_MAX = 50;

/** Massimo di sessioni settimanali di un atleta e a che punto è nella settimana (lunedì-domenica) di un giorno. */
export type WeeklyLoad = {
  max: number;
  /** sessioni in cui è inserito negli altri giorni della settimana, bozze comprese */
  otherDays: number;
  /** mattine e pomeriggi in cui si è segnato in tutta la settimana */
  booked: number;
};

/**
 * Atleti con un massimo settimanale. Li leggono gli admin e chi ha il permesso "Disponibili e orario"; per gli altri è vuoto.
 * Vuoto anche se la lettura non riesce, per esempio senza la migration 43: l'app funziona senza avvisi.
 */
export async function loadWeeklyLoads(db: SupabaseClient, day: string): Promise<Map<string, WeeklyLoad>> {
  const { data } = await db
    .rpc("weekly_sessions", { d: day })
    .returns<{ athlete_id: string; max_sessions: number; other_days: number; booked: number }[]>();
  return new Map(
    (Array.isArray(data) ? data : []).map((r) => [r.athlete_id, { max: r.max_sessions, otherDays: r.other_days, booked: r.booked }]),
  );
}

/** Massimo di un atleta, per la sua scheda: `max` null se non c'è. null se la lettura non riesce (senza la migration 43). */
export async function loadWeeklyLimit(db: SupabaseClient, athleteId: string): Promise<{ max: number | null } | null> {
  const { data, error } = await db.from("weekly_limits").select("max_sessions").eq("athlete_id", athleteId).maybeSingle();
  return error ? null : { max: data?.max_sessions ?? null };
}
