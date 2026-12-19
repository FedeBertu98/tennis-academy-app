"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isISODate, todayISO } from "@/lib/dates";
import { SLOTS, type Slot } from "@/lib/types";

export async function setAvailability(day: string, slot: Slot, present: boolean) {
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: "Dati non validi" };
  if (day < todayISO()) return { error: "Non puoi modificare i giorni passati" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sessione scaduta, accedi di nuovo" };

  const { error } = present
    ? await supabase
        .from("availability")
        .upsert(
          { athlete_id: user.id, day, slot },
          { onConflict: "athlete_id,day,slot", ignoreDuplicates: true },
        )
    : await supabase
        .from("availability")
        .delete()
        .match({ athlete_id: user.id, day, slot });

  if (error) return { error: "Salvataggio non riuscito, riprova" };
  revalidatePath("/presenze");
  return { ok: true };
}
