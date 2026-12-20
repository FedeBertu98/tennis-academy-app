"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isISODate } from "@/lib/dates";

type Result = { ok: true } | { error: string };
const TIME = /^\d{2}:\d{2}$/;

function done(): Result {
  revalidatePath("/admin/orario");
  return { ok: true };
}

export async function createSession(day: string, courtId: number, start: string, end: string): Promise<Result> {
  if (!isISODate(day) || !courtId || !TIME.test(start) || !TIME.test(end)) return { error: "Dati non validi" };
  if (start >= end) return { error: "L'ora di fine deve essere dopo l'inizio" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .insert({ day, court_id: courtId, start_time: start, end_time: end });
  return error ? { error: "Impossibile creare la sessione: " + error.message } : done();
}

export async function updateSession(id: number, start: string, end: string, label: string): Promise<Result> {
  if (!id || !TIME.test(start) || !TIME.test(end)) return { error: "Dati non validi" };
  if (start >= end) return { error: "L'ora di fine deve essere dopo l'inizio" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .update({ start_time: start, end_time: end, label: label.trim() || null })
    .eq("id", id);
  return error ? { error: "Modifica non riuscita: " + error.message } : done();
}

export async function deleteSession(id: number): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("sessions").delete().eq("id", id);
  return error ? { error: "Eliminazione non riuscita" } : done();
}

export async function assignAthlete(sessionId: number, athleteId: string, on: boolean): Promise<Result> {
  const supabase = await createClient();
  const { error } = on
    ? await supabase.from("session_athletes").insert({ session_id: sessionId, athlete_id: athleteId })
    : await supabase.from("session_athletes").delete().match({ session_id: sessionId, athlete_id: athleteId });
  if (error && !/duplicate/i.test(error.message)) return { error: "Operazione non riuscita" };
  return done();
}

export async function assignCoach(sessionId: number, coachId: string, on: boolean): Promise<Result> {
  const supabase = await createClient();
  const { error } = on
    ? await supabase.from("session_coaches").insert({ session_id: sessionId, coach_id: coachId })
    : await supabase.from("session_coaches").delete().match({ session_id: sessionId, coach_id: coachId });
  if (error && !/duplicate/i.test(error.message)) return { error: "Operazione non riuscita" };
  return done();
}

/** Copia campi e orari delle sessioni (senza atleti) da un altro giorno. */
export async function copyStructure(fromDay: string, toDay: string, withCoaches: boolean): Promise<Result> {
  if (!isISODate(fromDay) || !isISODate(toDay) || fromDay === toDay) return { error: "Date non valide" };
  const supabase = await createClient();
  const { data: src, error } = await supabase
    .from("sessions")
    .select("id, court_id, start_time, end_time, label, session_coaches(coach_id)")
    .eq("day", fromDay);
  if (error) return { error: "Lettura non riuscita" };
  if (!src?.length) return { error: "In quel giorno non ci sono sessioni" };

  for (const s of src) {
    const { data: created, error: e } = await supabase
      .from("sessions")
      .insert({ day: toDay, court_id: s.court_id, start_time: s.start_time, end_time: s.end_time, label: s.label })
      .select("id")
      .single();
    if (e || !created) return { error: "Copia interrotta: " + (e?.message ?? "") };
    const coaches = (s.session_coaches as { coach_id: string }[]) ?? [];
    if (withCoaches && coaches.length) {
      await supabase
        .from("session_coaches")
        .insert(coaches.map((c) => ({ session_id: created.id, coach_id: c.coach_id })));
    }
  }
  return done();
}

export async function publishDay(day: string): Promise<Result> {
  if (!isISODate(day)) return { error: "Data non valida" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_day", { d: day });
  if (error) return { error: error.message };
  revalidatePath("/orario");
  return done();
}

export async function unpublishDay(day: string): Promise<Result> {
  if (!isISODate(day)) return { error: "Data non valida" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("unpublish_day", { d: day });
  if (error) return { error: error.message };
  revalidatePath("/orario");
  return done();
}
