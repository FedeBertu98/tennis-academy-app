import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile, isProfileComplete } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayISO } from "@/lib/dates";
import { SLOTS, type Preferences, type PublishedSnapshot, type Slot } from "@/lib/types";
import { scheduledSessions, type Absence, type ChangeRequest } from "@/lib/late-changes";
import type { LateRequest } from "@/lib/late-requests";
import { inStage, loadStages } from "@/lib/stage";
import { StageNotice } from "./stage-notice";
import { AvailabilityList, type DayInfo } from "./availability-list";
import { SurfacesProvider } from "@/components/surfaces";
import { loadSurfaceChoices } from "@/lib/surfaces-server";
import { PushToggle } from "@/components/push-toggle";

const DAYS_AHEAD = 14;

export default function PresenzePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold"><T k="Le tue presenze" /></h1>
        <p className="text-sm text-stone-600">
          <T k="Tocca le sessioni a cui parteciperai (anche entrambe) prima della scadenza. Per ogni sessione indica la superficie che preferisci quel giorno ed eventuali esigenze di orario." />
        </p>
      </div>
      <Suspense fallback={<Loading />}>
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

  const [{ data: deadlines }, { data: rows }, { data: windows }, { data: requests }, { data: absenceWindows }, { data: absences }, { data: schedules }, { data: changes }, surfaces, stages] = await Promise.all([
    supabase.rpc("deadlines", { d_from: today, d_to: last }),
    supabase
      .from("availability")
      .select("day, slot, surface, time_pref, time_from, time_to, note")
      .eq("athlete_id", profile.id)
      .gte("day", today)
      .lte("day", last),
    supabase.rpc("late_windows", { d_from: today, d_to: last }),
    supabase
      .from("late_requests")
      .select("id, athlete_id, day, slot, message, status")
      .eq("athlete_id", profile.id)
      .gte("day", today)
      .lte("day", last)
      .returns<LateRequest[]>(),
    supabase.rpc("absence_windows", { d_from: today, d_to: last }),
    supabase
      .from("absences")
      .select("athlete_id, day, slot, reason")
      .eq("athlete_id", profile.id)
      .gte("day", today)
      .lte("day", last)
      .returns<Absence[]>(),
    supabase
      .from("training_days")
      .select("day, published_snapshot")
      .not("published_at", "is", null)
      .gte("day", today)
      .lte("day", last)
      .returns<{ day: string; published_snapshot: PublishedSnapshot | null }[]>(),
    supabase
      .from("change_requests")
      .select("id, athlete_id, day, slot, new_slot, surface, time_pref, time_from, time_to, note, reason, status")
      .eq("athlete_id", profile.id)
      .gte("day", today)
      .lte("day", last)
      .order("id", { ascending: false })
      .returns<ChangeRequest[]>(),
    loadSurfaceChoices(supabase),
    loadStages(supabase, profile.id),
  ]);
  const stage = stages.get(profile.id);
  const marked = new Set((rows ?? []).map((r) => `${r.day}|${r.slot}`));
  const absenceUntil = new Map(
    ((absenceWindows ?? []) as { day: string; slot: Slot; closes_at: string }[]).map((w) => [`${w.day}|${w.slot}`, w.closes_at]),
  );
  const snapshots = new Map((schedules ?? []).map((s) => [s.day, s.published_snapshot]));
  const closesAt = new Map(
    ((windows ?? []) as { day: string; slot: Slot; closes_at: string | null }[]).map((w) => [`${w.day}|${w.slot}`, w.closes_at]),
  );

  const days: DayInfo[] = ((deadlines ?? []) as { day: string; deadline_at: string; slots: Slot[] | null }[])
    .map((d) => ({
      day: d.day,
      deadline: d.deadline_at,
      // chi è in stage può segnarsi solo nei giorni e nelle fasce dello stage (lo controlla anche il
      // database), ma vede anche le presenze che gli ha aggiunto lo staff
      slots: (d.slots ?? []).filter((s) => SLOTS.includes(s) && (!stage || inStage(stage, d.day, s) || marked.has(`${d.day}|${s}`))),
      lateUntil: Object.fromEntries(SLOTS.map((s) => [s, closesAt.get(`${d.day}|${s}`) ?? null])) as DayInfo["lateUntil"],
      requests: (requests ?? []).filter((r) => r.day === d.day),
      absenceUntil: Object.fromEntries(
        SLOTS.map((s) => [s, absenceUntil.get(`${d.day}|${s}`) ?? null]),
      ) as DayInfo["absenceUntil"],
      changes: (changes ?? []).filter((c) => c.day === d.day),
      absences: (absences ?? []).filter((a) => a.day === d.day),
      scheduled: SLOTS.filter((s) => scheduledSessions(snapshots.get(d.day), profile.id, s).length > 0),
    }))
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
      {stage && <StageNotice stage={stage} today={today} />}
      {days.length === 0 && !stage && (
        <p className="card text-sm text-stone-600"><T k="Nei prossimi giorni non sono previsti allenamenti." /></p>
      )}
      <SurfacesProvider value={surfaces}>
        <AvailabilityList days={days} initial={entries} />
      </SurfacesProvider>
    </>
  );
}
