"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const SURF = ["terra_rossa", "cemento"];

export async function addCourt(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const surface = String(formData.get("surface") ?? "");
  if (!name || !SURF.includes(surface)) return;
  const supabase = await createClient();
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
  if (!id || !name || !SURF.includes(surface) || !Number.isFinite(sort_order)) return;
  const supabase = await createClient();
  await supabase.from("courts").update({ name, surface, sort_order, active }).eq("id", id);
  revalidatePath("/admin/campi");
}
