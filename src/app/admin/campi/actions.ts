"use server";

import { revalidatePath } from "next/cache";
import { validLimits, type CourtLimits } from "@/lib/court-limits";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { SURFACE_COLORS, SURFACE_NAME_MAX, isStandardSurface } from "@/lib/surfaces";
import { loadSurfaces } from "@/lib/surfaces-server";

export async function addCourt(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const surface = String(formData.get("surface") ?? "");
  if (!name) return;
  const supabase = await createClient();
  const { surfaces } = await loadSurfaces(supabase);
  if (!surfaces.some((s) => s.key === surface && s.active)) return;
  const { data } = await supabase.from("courts").select("min_athletes, max_athletes").returns<CourtLimits[]>();
  const courts = data ?? [];
  // se tutti i campi hanno gli stessi limiti, valgono anche per quello nuovo
  const [first] = courts;
  const same = first && courts.every((c) => c.min_athletes === first.min_athletes && c.max_athletes === first.max_athletes);
  await supabase.from("courts").insert({ name, surface, sort_order: courts.length + 1, ...(same ? first : {}) });
  revalidatePath("/admin/campi");
}

export async function updateCourt(formData: FormData) {
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  const surface = String(formData.get("surface") ?? "");
  const sort_order = Number(formData.get("sort_order"));
  const active = formData.get("active") === "on";
  if (!id || !name || !Number.isFinite(sort_order)) return;
  const supabase = await createClient();
  const [{ surfaces }, { data: court }] = await Promise.all([
    loadSurfaces(supabase),
    supabase.from("courts").select("surface").eq("id", id).maybeSingle(),
  ]);
  // un campo può tenere la sua superficie anche se non è più utilizzabile per quelli nuovi
  if (surface !== court?.surface && !surfaces.some((s) => s.key === surface && s.active)) return;
  await supabase.from("courts").update({ name, surface, sort_order, active }).eq("id", id);
  revalidatePath("/admin/campi");
}

export async function saveLimits(rows: ({ id: number } & CourtLimits)[]): Promise<{ ok: true } | { error: string }> {
  const t = await getT();
  if (!Array.isArray(rows) || !rows.every((r) => Number.isInteger(r?.id) && validLimits(r)))
    return { error: t("Controlla i numeri: il minimo non può superare il massimo.") };
  // un solo aggiornamento per ogni coppia di valori
  const groups = new Map<string, CourtLimits & { ids: number[] }>();
  for (const { id, min_athletes, max_athletes } of rows) {
    const key = `${min_athletes}|${max_athletes}`;
    const group = groups.get(key) ?? { min_athletes, max_athletes, ids: [] };
    group.ids.push(id);
    groups.set(key, group);
  }
  const supabase = await createClient();
  const results = await Promise.all(
    [...groups.values()].map(({ ids, ...limits }) =>
      supabase.from("courts").update(limits, { count: "exact" }).in("id", ids),
    ),
  );
  revalidatePath("/admin/campi");
  revalidatePath("/admin/orario");
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: translateKnown(t, failed.error.message) };
  if (results.some((r) => !r.count)) return { error: t("Non salvato: permesso negato.") };
  return { ok: true };
}

export type SurfaceResult = { ok: true } | { error: string };

async function finish(res: { error: { code: string; message: string } | null; count: number | null }): Promise<SurfaceResult> {
  const t = await getT();
  if (res.error?.code === "23505") return { error: t("Questa superficie c'è già.") };
  if (res.error) return { error: translateKnown(t, res.error.message) };
  if (!res.count) return { error: t("Non salvato: permesso negato.") };
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
  revalidatePath("/orario");
  return { ok: true };
}

function parse(name: string, color: string) {
  const clean = String(name ?? "").trim().replace(/\s+/g, " ").slice(0, SURFACE_NAME_MAX);
  return clean && SURFACE_COLORS.includes(color) ? { name: clean, color } : null;
}

export async function addSurface(name: string, color: string): Promise<SurfaceResult> {
  const value = parse(name, color);
  if (!value) return { error: (await getT())("Dati non validi") };
  const supabase = await createClient();
  return finish(await supabase.from("surfaces").insert(value, { count: "exact" }));
}

export async function setSurfaceActive(key: string, active: boolean): Promise<SurfaceResult> {
  const supabase = await createClient();
  return finish(await supabase.from("surfaces").update({ active: active === true }, { count: "exact" }).eq("key", key));
}

export async function updateSurface(key: string, name: string, color: string): Promise<SurfaceResult> {
  const value = parse(name, color);
  if (!value || isStandardSurface(key)) return { error: (await getT())("Dati non validi") };
  const supabase = await createClient();
  return finish(await supabase.from("surfaces").update(value, { count: "exact" }).eq("key", key));
}

export async function deleteSurface(key: string): Promise<SurfaceResult> {
  if (isStandardSurface(key)) return { error: (await getT())("Dati non validi") };
  const supabase = await createClient();
  return finish(await supabase.from("surfaces").delete({ count: "exact" }).eq("key", key));
}
