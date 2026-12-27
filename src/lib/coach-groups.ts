import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgeGroup, RankingCategory } from "./coach-group-options";

export type CoachGroups = { ages: AgeGroup[]; rankings: RankingCategory[] };

/**
 * Categorie di età e categorie di classifica scelti per un allenatore. Li legge solo un admin (migration 34).
 * null se la lettura non riesce: meglio non mostrare la scelta che mostrarla vuota e far cancellare quella salvata.
 */
export async function loadCoachGroups(db: SupabaseClient, coachId: string): Promise<CoachGroups | null> {
  const { data, error } = await db.from("coach_groups").select("age_groups, ranking_groups").eq("coach_id", coachId).maybeSingle();
  if (error) return null;
  return { ages: data?.age_groups ?? [], rankings: data?.ranking_groups ?? [] };
}
