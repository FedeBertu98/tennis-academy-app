import type { Slot } from "./types";

export type FitnessSession = { day: string; slot: Slot; types: string[]; note: string | null; negative: boolean };
/** Un atleta con i suoi allenamenti di preparazione del mese, dal più recente. */
export type FitnessAthlete = { id: string; first_name: string; last_name: string; sessions: FitnessSession[] };

/** Totali di un periodo (funzione fitness_stats, migration 41): le sessioni negative sono contate solo in `negative`. */
export type FitnessStats = {
  days: { day: string; athletes: number; morning: number; afternoon: number }[];
  athletes: { id: string; sessions: number; negative: number }[];
  types: { name: string; count: number }[];
};

/** Le sessioni che contano nel riepilogo: quelle negative restano fuori. */
export const counted = (sessions: FitnessSession[]) => sessions.filter((s) => !s.negative);

/** Quante volte compare ogni tipo di allenamento, dal più frequente; le negative non contano. */
export function countTypes(sessions: FitnessSession[]) {
  const counts = new Map<string, number>();
  for (const s of counted(sessions)) for (const name of s.types) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "it"));
}
