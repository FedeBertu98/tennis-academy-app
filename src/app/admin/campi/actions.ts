"use server";

import { revalidatePath } from "next/cache";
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
  const { count } = await supabase.from("courts").select("id", { count: "exact", head: true });
  await supabase.from("courts").insert({ name, surface, sort_order: (count ?? 0) + 1 });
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
