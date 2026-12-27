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

/** Dice se un giorno già passato era di allenamento: regola settimanale di oggi più le eccezioni per giorno. */
export async function pastTrainingDays(supabase: Supa): Promise<(day: string) => boolean> {
  const [{ data: settings }, { data: exceptions }] = await Promise.all([
    supabase.from("settings").select("weekly_slots").eq("id", 1).maybeSingle(),
    supabase.from("training_days").select("day, slots").not("slots", "is", null).lt("day", todayISO()),
  ]);
  const weekly = settings?.weekly_slots as Record<string, string[]> | undefined;
  const byDay = new Map((exceptions ?? []).map((e) => [e.day as string, e.slots as string[]]));
  return (day) => {
    // 1 = lunedì … 7 = domenica
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay() || 7;
    const slots = byDay.get(day) ?? (weekly ? weekly[weekday] : undefined);
    return weekly || slots ? Boolean(slots?.length) : true;
  };
}

/** I giorni passati sono di sola lettura. */
export function isPastDay(day: string) {
  return day < todayISO();
}
