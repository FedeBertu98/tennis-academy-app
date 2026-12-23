"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { isISODate } from "@/lib/dates";
import { parsePreferences } from "@/lib/preferences";
import { SLOTS, type Preferences, type Slot } from "@/lib/types";

type Result = { ok: true } | { error: string };

const CLOSED = "La scadenza per questo giorno è passata: contatta lo staff.";

async function ctx() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

async function isClosed(supabase: Awaited<ReturnType<typeof createClient>>, day: string) {
  const { data } = await supabase.rpc("deadline_for", { d: day });
  return !data || new Date(data as string).getTime() <= Date.now();
}

export async function setAvailability(
  day: string,
  slot: Slot,
  present: boolean,
  prefs?: Partial<Preferences>,
): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: t("Dati non validi") };
  const { supabase, user } = await ctx();
  if (!user) return { error: t("Sessione scaduta, accedi di nuovo") };
  if (await isClosed(supabase, day)) return { error: t(CLOSED) };

  let error;
  if (present) {
    const parsed = parsePreferences(prefs ?? {});
    if ("error" in parsed) return { error: t(parsed.error) };
    ({ error } = await supabase
      .from("availability")
      .upsert(
        { athlete_id: user.id, day, slot, ...parsed.value },
        { onConflict: "athlete_id,day,slot", ignoreDuplicates: true },
      ));
  } else {
    ({ error } = await supabase.from("availability").delete().match({ athlete_id: user.id, day, slot }));
  }
  if (error) return { error: t("Salvataggio non riuscito, riprova") };
  revalidatePath("/presenze");
  return { ok: true };
}

export async function savePreferences(day: string, slot: Slot, prefs: Partial<Preferences>): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !SLOTS.includes(slot)) return { error: t("Dati non validi") };
  const parsed = parsePreferences(prefs);
  if ("error" in parsed) return { error: t(parsed.error) };

  const { supabase, user } = await ctx();
  if (!user) return { error: t("Sessione scaduta, accedi di nuovo") };
  if (await isClosed(supabase, day)) return { error: t(CLOSED) };

  const { error, count } = await supabase
    .from("availability")
    .update(parsed.value, { count: "exact" })
    .match({ athlete_id: user.id, day, slot });
  if (error || !count) return { error: t("Salvataggio non riuscito, riprova") };
  revalidatePath("/presenze");
  return { ok: true };
}
