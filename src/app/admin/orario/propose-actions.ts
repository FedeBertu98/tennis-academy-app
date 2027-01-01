"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import type { StaffAbsence } from "@/lib/coach-absences";
import type { AgeGroup, RankingCategory } from "@/lib/coach-group-options";
import { isISODate } from "@/lib/dates";
import { fullProfiles } from "@/lib/full-profiles";
import { guestId, guestKey } from "@/lib/guests";
import { getT } from "@/lib/i18n/server";
import { inactiveIds } from "@/lib/inactive";
import { proposeSchedule, type ProposePerson, type ProposeSession } from "@/lib/propose";
import type { Draft } from "@/lib/propose-draft";
import { FITP_RANKINGS } from "@/lib/ranking";
import { readSlotSets } from "@/lib/slot-sets";
import { createClient } from "@/lib/supabase/server";
import { isPastDay } from "@/lib/training-days";
import type { Court, GuestRow, Preferences, Profile, Slot } from "@/lib/types";
import { loadWeeklyLoads } from "@/lib/weekly-limits";

type Db = Awaited<ReturnType<typeof createClient>>;
type PersonRow = Pick<Profile, "id" | "sex" | "birth_date" | "ranking_fitp" | "ranking_int" | "utr">;

const PAST = "Le giornate passate non sono modificabili";

/**
 * Riempie l'orario di un giorno con una bozza calcolata a regole (src/lib/propose.ts). Non pubblica e non avvisa nessuno.
 * Solo per gli admin: usa date di nascita, allenatori preferiti e gruppi degli allenatori, che gli altri non possono leggere.
 */
export async function proposeDay(day: string, setId: string, coachIds: string[]): Promise<{ draft: Draft } | { error: string }> {
  await requireRole("admin");
  const t = await getT();
  if (!isISODate(day) || !Array.isArray(coachIds) || !coachIds.every((c) => typeof c === "string")) return { error: t("Dati non validi") };
  if (isPastDay(day)) return { error: t(PAST) };
  const db = await createClient();

  const [courts, sessions, availability, guests, absences, staffAbsences, coaches, groups, preferred, settings, people, off, weekly] = await Promise.all([
    db.from("courts").select("id, name, surface, active, sort_order, min_athletes, max_athletes").eq("active", true).order("sort_order").order("id").returns<Court[]>(),
    db
      .from("sessions")
      .select("id, kind, court_id, start_time, end_time, label, cancelled_at, session_athletes(athlete_id), session_coaches(coach_id), session_guests(guest_id)")
      .eq("day", day),
    db.from("availability").select("athlete_id, slot, surface, time_pref, time_from, time_to, note").eq("day", day),
    db.from("guests").select("id, slot, name, level, surface, time_pref, time_from, time_to, note").eq("day", day).order("id").returns<GuestRow[]>(),
    db.from("absences").select("athlete_id, slot").eq("day", day),
    db.rpc("staff_absences", { d: day }),
    db.from("profiles").select("id").in("role", ["coach", "admin"]).order("id"),
    db.from("coach_groups").select("coach_id, age_groups, ranking_groups"),
    db.from("preferred_coaches").select("athlete_id, coach_id"),
    db.from("settings").select("standard_slots, slot_sets").eq("id", 1).maybeSingle(),
    fullProfiles(db, (profiles) =>
      profiles.select("id, sex, birth_date, ranking_fitp, ranking_int, utr").eq("role", "athlete").order("id").returns<PersonRow[]>(),
    ),
    inactiveIds(db),
    loadWeeklyLoads(db, day),
  ]);
  // senza uno di questi dati la bozza potrebbe non rispettare una regola: meglio non farla
  if ([courts, sessions, availability, guests, absences, staffAbsences, coaches, groups, preferred, settings, people].some((r) => r.error))
    return { error: t("Lettura non riuscita") };

  const sets = readSlotSets(settings.data, t("Fasce standard"));
  const set = sets.find((s) => s.id === setId);
  if (sets.length && !set) return { error: t("Questo gruppo di fasce non c'è più: ricarica la pagina") };

  const byId = new Map<string, ProposePerson>();
  for (const p of (people.data ?? []) as PersonRow[]) if (!off.has(p.id)) byId.set(p.id, { ...p, slots: {}, weekly: weekly.get(p.id) });
  for (const r of (availability.data ?? []) as (Preferences & { athlete_id: string; slot: Slot })[]) {
    const p = byId.get(r.athlete_id);
    if (p) p.slots[r.slot] = r;
  }
  for (const r of (absences.data ?? []) as { athlete_id: string; slot: Slot }[]) {
    const p = byId.get(r.athlete_id);
    if (p) p.absent = [...(p.absent ?? []), r.slot];
  }
  for (const g of guests.data ?? []) {
    const ranking = guestRanking(g.level);
    byId.set(guestKey(g.id), {
      id: guestKey(g.id),
      sex: null,
      birth_date: null,
      ranking_fitp: ranking,
      ranking_int: null,
      utr: null,
      unknownLevel: !ranking,
      slots: { [g.slot]: g },
    });
  }

  const current: ProposeSession[] = (sessions.data ?? []).map((s) => ({
    id: s.id,
    kind: s.kind === "blocked" ? "blocked" : "training",
    court_id: s.court_id,
    start: String(s.start_time).slice(0, 5),
    end: String(s.end_time).slice(0, 5),
    label: s.label,
    cancelled: Boolean(s.cancelled_at),
    athletes: [
      ...(s.session_athletes as { athlete_id: string }[]).map((a) => a.athlete_id),
      ...(s.session_guests as { guest_id: number }[]).map((g) => guestKey(g.guest_id)),
    ],
    coaches: (s.session_coaches as { coach_id: string }[]).map((c) => c.coach_id),
  }));

  const groupOf = new Map((groups.data ?? []).map((g) => [g.coach_id as string, g]));
  const { sessions: proposed, leftOut } = proposeSchedule({
    day,
    courts: courts.data ?? [],
    slots: set?.slots ?? [],
    sessions: current,
    people: [...byId.values()].filter((p) => Object.keys(p.slots).length),
    coaches: (coaches.data ?? [])
      .filter((c) => coachIds.includes(c.id) && !off.has(c.id))
      .map((c) => ({
        id: c.id as string,
        ages: (groupOf.get(c.id)?.age_groups ?? []) as AgeGroup[],
        rankings: (groupOf.get(c.id)?.ranking_groups ?? []) as RankingCategory[],
      })),
    absentCoaches: new Set(((staffAbsences.data ?? []) as StaffAbsence[]).map((a) => `${a.coach_id}|${a.slot}`)),
    preferredCoaches: new Set((preferred.data ?? []).map((p) => `${p.athlete_id}|${p.coach_id}`)),
  });
  if (!proposed.length)
    return {
      error: leftOut.length
        ? t("Nessuno dei disponibili rimasti può essere inserito: mancano campi liberi, o non vanno bene gli orari o il massimo settimanale")
        : t("Non c'è nessuno da inserire: tutti i disponibili sono già in orario"),
    };

  const toCreate = proposed.filter((s) => s.id === null);
  const draft: Draft = { day, created: [], people: [], coaches: [], leftOut };
  if (toCreate.length) {
    const { data: created, error } = await db
      .from("sessions")
      .insert(toCreate.map((s) => ({ day, court_id: s.court_id, start_time: s.start, end_time: s.end, kind: "training" })))
      .select("id, court_id, start_time");
    if (error) return { error: t("Impossibile creare la sessione: {error}", { error: error.message }) };
    for (const s of toCreate) s.id = created.find((c) => c.court_id === s.court_id && String(c.start_time).slice(0, 5) === s.start)?.id ?? null;
    draft.created = created.map((c) => c.id);
  }
  const ready = proposed.flatMap((s) => (s.id === null ? [] : [{ ...s, id: s.id }]));
  draft.people = ready.flatMap((s) => s.athletes.map((a) => [s.id, a] as [number, string]));
  draft.coaches = ready.flatMap((s) => s.coaches.map((c) => [s.id, c] as [number, string]));

  const athletes = draft.people.flatMap(([session_id, id]) => (guestId(id) === null ? [{ session_id, athlete_id: id }] : []));
  const visitors = draft.people.flatMap(([session_id, id]) => {
    const guest_id = guestId(id);
    return guest_id === null ? [] : [{ session_id, guest_id }];
  });
  const results = await Promise.all([
    ...(athletes.length ? [db.from("session_athletes").insert(athletes)] : []),
    ...(visitors.length ? [db.from("session_guests").insert(visitors)] : []),
    ...(draft.coaches.length ? [db.from("session_coaches").insert(draft.coaches.map(([session_id, coach_id]) => ({ session_id, coach_id })))] : []),
  ]);
  if (ready.length < proposed.length || results.some((r) => r.error)) {
    // niente bozze a metà: si torna a com'era
    await undo(db, draft);
    revalidatePath("/admin/orario");
    return { error: t("Operazione non riuscita") };
  }
  revalidatePath("/admin/orario");
  return { draft };
}

/** Toglie una bozza proposta: le sessioni che ha creato e chi ha inserito in quelle che c'erano già. */
export async function discardProposal(draft: Draft): Promise<{ ok: true } | { error: string }> {
  await requireRole("admin");
  const t = await getT();
  const pairs = (v: unknown) => Array.isArray(v) && v.every((p) => Array.isArray(p) && Number.isInteger(p[0]) && typeof p[1] === "string");
  if (!isISODate(draft?.day) || !Array.isArray(draft.created) || !draft.created.every(Number.isInteger) || !pairs(draft.people) || !pairs(draft.coaches))
    return { error: t("Dati non validi") };
  if (isPastDay(draft.day)) return { error: t(PAST) };
  const ok = await undo(await createClient(), draft);
  revalidatePath("/admin/orario");
  return ok ? { ok: true } : { error: t("Operazione non riuscita") };
}

async function undo(db: Db, draft: Draft) {
  // solo sessioni di quel giorno, anche se dal browser arriva altro
  const { data, error } = await db.from("sessions").select("id").eq("day", draft.day);
  if (error) return false;
  const ofDay = new Set(data.map((s) => s.id as number));
  const created = new Set(draft.created.filter((id) => ofDay.has(id)));
  const kept = (list: [number, string][]) => {
    const m = new Map<number, string[]>();
    for (const [id, who] of list) if (ofDay.has(id) && !created.has(id)) m.set(id, [...(m.get(id) ?? []), who]);
    return [...m];
  };
  const results = await Promise.all([
    ...(created.size ? [db.from("sessions").delete().eq("day", draft.day).in("id", [...created])] : []),
    ...kept(draft.people).flatMap(([id, who]) => {
      const athletes = who.filter((w) => guestId(w) === null);
      const guests = who.flatMap((w) => guestId(w) ?? []);
      return [
        ...(athletes.length ? [db.from("session_athletes").delete().eq("session_id", id).in("athlete_id", athletes)] : []),
        ...(guests.length ? [db.from("session_guests").delete().eq("session_id", id).in("guest_id", guests)] : []),
      ];
    }),
    ...kept(draft.coaches).map(([id, who]) => db.from("session_coaches").delete().eq("session_id", id).in("coach_id", who)),
  ]);
  return results.every((r) => !r.error);
}

/** Classifica FITP scritta nel livello di un ospite, es. "FITP 3.2"; null se non c'è. */
function guestRanking(level: string | null) {
  const found = /\b([1-4])[.,](\d|NC)\b/i.exec(level ?? "");
  const ranking = found && `${found[1]}.${found[2].toUpperCase()}`;
  return ranking && FITP_RANKINGS.includes(ranking) ? ranking : null;
}
