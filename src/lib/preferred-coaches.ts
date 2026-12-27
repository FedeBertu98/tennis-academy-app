import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { inactiveIds } from "./inactive";

export type CoachChoice = { id: string; name: string; preferred: boolean; inactive: boolean };

/**
 * Allenatori tra cui scegliere i preferiti di un atleta: gli stessi che si possono assegnare in Orario,
 * più quelli già scelti anche se oggi disattivati. Li legge solo un admin (migration 33).
 * null se la lettura non riesce: meglio non mostrare la scelta che mostrarla vuota e far cancellare i preferiti.
 */
export async function loadCoachChoices(db: SupabaseClient, athleteId: string): Promise<CoachChoice[] | null> {
  const [coaches, chosen, off] = await Promise.all([
    db.from("profiles").select("id, first_name, last_name").in("role", ["coach", "admin"]).order("last_name").order("first_name"),
    db.from("preferred_coaches").select("coach_id").eq("athlete_id", athleteId),
    inactiveIds(db),
  ]);
  if (coaches.error || chosen.error) return null;
  const preferred = new Set(chosen.data.map((r) => r.coach_id as string));
  return coaches.data
    .map((c) => ({
      id: c.id as string,
      name: `${c.last_name} ${c.first_name}`.trim(),
      preferred: preferred.has(c.id),
      inactive: off.has(c.id),
    }))
    .filter((c) => c.preferred || !c.inactive);
}
