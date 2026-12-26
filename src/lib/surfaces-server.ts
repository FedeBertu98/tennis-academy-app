import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { STANDARD_SURFACES, type SurfaceInfo } from "./surfaces";

/** Elenco delle superfici; finché non è stata eseguita la migration 21 valgono terra rossa e cemento. */
export async function loadSurfaces(db: SupabaseClient): Promise<{ surfaces: SurfaceInfo[]; editable: boolean }> {
  const { data } = await db.from("surfaces").select("key, name, color, active").order("created_at").returns<SurfaceInfo[]>();
  return data ? { surfaces: data, editable: true } : { surfaces: STANDARD_SURFACES, editable: false };
}

/** Elenco completo e superfici su cui si può davvero giocare, cioè quelle dei campi attivi. */
export async function loadSurfaceChoices(db: SupabaseClient) {
  const [{ surfaces }, { data: courts }] = await Promise.all([
    loadSurfaces(db),
    db.from("courts").select("surface").eq("active", true),
  ]);
  const used = new Set((courts ?? []).map((c) => c.surface as string));
  const offered = surfaces.filter((s) => (used.size ? used.has(s.key) : s.active)).map((s) => s.key);
  return { surfaces, offered };
}
