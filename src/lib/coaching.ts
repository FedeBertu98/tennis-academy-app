import type { SupabaseClient } from "@supabase/supabase-js";

/** true se la persona è assegnata come allenatore ad almeno una sessione. Le sessioni in bozza le legge solo un admin. */
export async function isCoaching(supabase: SupabaseClient, id: string) {
  const { data } = await supabase.from("session_coaches").select("session_id").eq("coach_id", id).limit(1);
  return Boolean(data?.length);
}
