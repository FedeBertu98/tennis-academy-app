"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

export async function changeRole(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "") as Role;
  if (!["athlete", "coach", "admin"].includes(role)) return;
  const supabase = await createClient();
  // La funzione nel database controlla che chi chiama sia admin
  await supabase.rpc("set_user_role", { target: id, new_role: role });
  revalidatePath("/admin/utenti");
}
