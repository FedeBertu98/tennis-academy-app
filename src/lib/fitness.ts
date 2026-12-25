import type { Slot } from "./types";

export type FitnessSession = { day: string; slot: Slot; types: string[]; note: string | null };
/** Un atleta con i suoi allenamenti di preparazione del mese, dal più recente. */
export type FitnessAthlete = { id: string; first_name: string; last_name: string; sessions: FitnessSession[] };

/** Quante volte compare ogni tipo di allenamento, dal più frequente. */
export function countTypes(sessions: FitnessSession[]) {
  const counts = new Map<string, number>();
  for (const s of sessions) for (const name of s.types) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "it"));
}
