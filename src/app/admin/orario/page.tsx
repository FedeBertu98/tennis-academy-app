import { inactiveIds } from "@/lib/inactive";
import { loadStages } from "@/lib/stage";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Loading } from "@/components/lang";
import { createClient } from "@/lib/supabase/server";
import type { StaffAbsence } from "@/lib/coach-absences";
import { addDays, isISODate } from "@/lib/dates";
import { isPastDay, nextTrainingDay } from "@/lib/training-days";
import { rankingLabel } from "@/lib/ranking";
import { fingerprint, type DraftSession, type PoolAthlete } from "@/lib/schedule";
import { guestKey } from "@/lib/guests";
import type { Court, GuestRow, Preferences, Profile, PublishedSnapshot, Slot } from "@/lib/types";
import { loadWeeklyLoads } from "@/lib/weekly-limits";
import { getT } from "@/lib/i18n/server";
import { readSlotSets } from "@/lib/slot-sets";
import { loadSurfaceChoices } from "@/lib/surfaces-server";
import { SurfacesProvider } from "@/components/surfaces";
import { Editor } from "./editor";

export default function OrarioAdminPage({ searchParams }: PageProps<"/admin/orario">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

type AthleteRow = Pick<Profile, "id" | "first_name" | "last_name" | "ranking_fitp" | "ranking_int" | "utr" | "sex">;

async function Content({ searchParams }: Pick<PageProps<"/admin/orario">, "searchParams">) {
  const me = await requirePermission("schedule");
  const sp = await searchParams;
  const supabase = await createClient();
  const isAdmin = me.role === "admin";
  const day = isISODate(sp.giorno) ? sp.giorno : await nextTrainingDay(supabase);

  const [courtsRes, sessionsRes, availRes, athletesRes, coachesRes, dayRes, settingsRes, lateRes, absentRes, changesRes, coachAbsRes, choices, guestsRes] = await Promise.all([
    supabase.from("courts").select("id, name, surface, active, sort_order, min_athletes, max_athletes").order("sort_order").order("id").returns<Court[]>(),
    supabase
      .from("sessions")
      .select("id, kind, court_id, start_time, end_time, label, cancelled_at, cancel_message, session_athletes(athlete_id, note), session_coaches(coach_id), session_guests(guest_id, note)")
      .eq("day", day)
      .order("start_time"),
    supabase
      .from("availability")
      .select("athlete_id, slot, surface, time_pref, time_from, time_to, note")
      .eq("day", day),
    supabase
      .from("profiles")
      .select("id, first_name, last_name, ranking_fitp, ranking_int, utr, sex")
      .eq("role", "athlete")
      .order("last_name")
      .returns<AthleteRow[]>(),
    supabase.from("profiles").select("id, first_name, last_name").in("role", ["coach", "admin"]).order("last_name"),
    supabase.from("training_days").select("published_at, published_snapshot").eq("day", day).maybeSingle(),
    supabase.from("settings").select("standard_slots, slot_sets").eq("id", 1).maybeSingle(),
    supabase.from("late_requests").select("athlete_id, slot, status").eq("day", day).neq("status", "rejected"),
    supabase.from("absences").select("athlete_id, slot").eq("day", day),
    supabase.from("change_requests").select("id").eq("day", day).eq("status", "pending"),
    supabase.rpc("staff_absences", { d: day }),
    loadSurfaceChoices(supabase),
    supabase.from("guests").select("id, slot, name, level, surface, time_pref, time_from, time_to, note").eq("day", day).order("name").returns<GuestRow[]>(),
  ]);

  const sessions: DraftSession[] = (sessionsRes.data ?? []).map((s) => {
    const people = [
      ...((s.session_athletes as { athlete_id: string; note: string | null }[]) ?? []).map((a) => ({ id: a.athlete_id, note: a.note })),
      ...((s.session_guests as { guest_id: number; note: string | null }[]) ?? []).map((g) => ({ id: guestKey(g.guest_id), note: g.note })),
    ];
    return {
      id: s.id,
      kind: s.kind === "blocked" ? "blocked" : "training",
      court_id: s.court_id,
      start: String(s.start_time).slice(0, 5),
      end: String(s.end_time).slice(0, 5),
      label: s.label,
      athletes: people.map((p) => p.id),
      notes: Object.fromEntries(people.filter((p) => p.note).map((p) => [p.id, p.note as string])),
      coaches: ((s.session_coaches as { coach_id: string }[]) ?? []).map((c) => c.coach_id),
      cancelled: Boolean(s.cancelled_at),
      cancelMessage: s.cancel_message,
    };
  });

  const [off, stages, weekly, usualCoaches] = await Promise.all([inactiveIds(supabase), loadStages(supabase), loadWeeklyLoads(supabase, day), isAdmin && !isPastDay(day) ? recentCoaches(supabase, day) : []]);
  const athletes: PoolAthlete[] = (athletesRes.data ?? []).map((a) => ({
    id: a.id,
    name: `${a.last_name} ${a.first_name}`.trim(),
    ranking: rankingLabel(a),
    sex: a.sex,
    slots: {},
    inactive: off.has(a.id),
    stage: stages.has(a.id),
    weekly: weekly.get(a.id),
  }));
  const byId = new Map(athletes.map((a) => [a.id, a]));
  for (const r of (availRes.data ?? []) as (Preferences & { athlete_id: string; slot: Slot })[]) {
    const a = byId.get(r.athlete_id);
    if (a)
      a.slots[r.slot] = {
        surface: r.surface,
        time_pref: r.time_pref,
        time_from: r.time_from,
        time_to: r.time_to,
        note: r.note,
      };
  }

  const lateRows = (lateRes.data ?? []) as { athlete_id: string; slot: Slot; status: string }[];
  for (const r of lateRows) {
    const a = byId.get(r.athlete_id);
    if (a && r.status === "accepted") a.late = [...(a.late ?? []), r.slot];
  }

  for (const r of (absentRes.data ?? []) as { athlete_id: string; slot: Slot }[]) {
    const a = byId.get(r.athlete_id);
    if (a) a.absent = [...(a.absent ?? []), r.slot];
  }

  for (const g of guestsRes.data ?? [])
    athletes.push({
      id: guestKey(g.id),
      name: g.name,
      ranking: g.level ?? "",
      sex: null,
      slots: { [g.slot]: { surface: g.surface, time_pref: g.time_pref, time_from: g.time_from, time_to: g.time_to, note: g.note } },
      guest: true,
    });

  const published = dayRes.data?.published_snapshot as PublishedSnapshot | null | undefined;
  const draftFp = fingerprint(
    sessions.map((s) => ({
      kind: s.kind,
      court: s.court_id,
      start: s.start,
      end: s.end,
      label: s.label,
      athletes: s.athletes.map((a) => `${a}|${s.notes[a] ?? ""}`),
      coaches: s.coaches,
    })),
  );
  const publishedFp = published
    ? fingerprint(
        published.sessions.map((s) => ({
          kind: s.kind ?? "training",
          court: s.court.id,
          start: s.start,
          end: s.end,
          label: s.label,
          athletes: [...s.athletes, ...(s.guests ?? []).map((g) => ({ ...g, id: guestKey(g.id) }))].map(
            (a) => `${a.id}|${a.note ?? ""}`,
          ),
          coaches: s.coaches.map((c) => c.id),
        })),
      )
    : null;

  return (
    <SurfacesProvider value={choices}>
      <Editor
        day={day}
        courts={courtsRes.data ?? []}
        surfaces={choices.surfaces}
        sessions={sessions}
        published={dayRes.data?.published_at ? (published?.sessions ?? []) : []}
        athletes={athletes}
        coaches={(coachesRes.data ?? []).filter((c) => !off.has(c.id)).map((c) => ({ id: c.id, name: `${c.last_name} ${c.first_name}`.trim() }))}
        coachAbsences={(coachAbsRes.data ?? []) as StaffAbsence[]}
        publishedAt={dayRes.data?.published_at ?? null}
        upToDate={publishedFp !== null && publishedFp === draftFp}
        pendingRequests={lateRows.filter((r) => r.status === "pending").length + (changesRes.data?.length ?? 0)}
        readOnly={isPastDay(day)}
        canDelete={isAdmin}
        canPropose={isAdmin}
        usualCoaches={usualCoaches}
        canEditCourts={can(me, "courts")}
        canSeeAbsences={can(me, "absences")}
        slotSets={readSlotSets(settingsRes.data, (await getT())("Fasce standard"))}
      />
    </SurfacesProvider>
  );
}

/** Allenatori con almeno un allenamento nelle quattro settimane prima del giorno, per proporli già spuntati. */
async function recentCoaches(db: Awaited<ReturnType<typeof createClient>>, day: string): Promise<string[]> {
  const { data } = await db
    .from("sessions")
    .select("session_coaches(coach_id), session_athletes(athlete_id)")
    .eq("kind", "training")
    .gte("day", addDays(day, -28))
    .lt("day", day)
    .returns<{ session_coaches: { coach_id: string }[]; session_athletes: unknown[] }[]>();
  return [...new Set((data ?? []).filter((s) => s.session_athletes.length).flatMap((s) => s.session_coaches.map((c) => c.coach_id)))];
}
