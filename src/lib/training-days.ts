import "server-only";
import { addDays, todayISO } from "./dates";
import type { createClient } from "./supabase/server";

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Primo giorno di allenamento da domani in avanti (entro 14 giorni), altrimenti domani. */
export async function nextTrainingDay(supabase: Supa) {
  const tomorrow = addDays(todayISO(), 1);
  const { data } = await supabase.rpc("deadlines", { d_from: tomorrow, d_to: addDays(tomorrow, 13) });
  const first = ((data ?? []) as { day: string; slots: string[] | null }[]).find((d) => (d.slots ?? []).length > 0);
  return first?.day ?? tomorrow;
}

/** I giorni passati sono di sola lettura. */
export function isPastDay(day: string) {
  return day < todayISO();
}
