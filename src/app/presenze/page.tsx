import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile, isProfileComplete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayISO } from "@/lib/dates";
import { SLOTS, type Preferences, type Slot } from "@/lib/types";
import { AvailabilityList, type DayInfo } from "./availability-list";
import { PushToggle } from "@/components/push-toggle";

const DAYS_AHEAD = 14;

export default function PresenzePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Le tue presenze</h1>
        <p className="text-sm text-stone-600">
          Tocca le sessioni a cui parteciperai (anche entrambe) prima della scadenza. Per ogni
          sessione indica la superficie che preferisci quel giorno ed eventuali esigenze di orario.
        </p>
      </div>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const profile = await getCurrentProfile();
  if (!isProfileComplete(profile)) redirect("/profilo?benvenuto=1");

  const today = todayISO();
  const last = addDays(today, DAYS_AHEAD - 1);
  const supabase = await createClient();

  const [{ data: deadlines }, { data: rows }] = await Promise.all([
    supabase.rpc("deadlines", { d_from: today, d_to: last }),
    supabase
      .from("availability")
      .select("day, slot, surface, time_pref, time_from, time_to, note")
      .eq("athlete_id", profile.id)
      .gte("day", today)
      .lte("day", last),
  ]);

  const days: DayInfo[] = ((deadlines ?? []) as { day: string; deadline_at: string; slots: Slot[] | null }[])
    .map((d) => ({ day: d.day, deadline: d.deadline_at, slots: (d.slots ?? []).filter((s) => SLOTS.includes(s)) }))
    .filter((d) => d.slots.length > 0);

  const entries: Record<string, Preferences> = {};
  for (const r of (rows ?? []) as (Preferences & { day: string; slot: Slot })[]) {
    entries[`${r.day}|${r.slot}`] = {
      surface: r.surface,
      time_pref: r.time_pref,
      time_from: r.time_from?.slice(0, 5) ?? null,
      time_to: r.time_to?.slice(0, 5) ?? null,
      note: r.note,
    };
  }

  return (
    <>
      <PushToggle />
      {days.length === 0 && (
        <p className="card text-sm text-stone-600">Nei prossimi giorni non sono previsti allenamenti.</p>
      )}
      <AvailabilityList days={days} initial={entries} />
    </>
  );
}
