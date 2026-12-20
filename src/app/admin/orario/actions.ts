"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isISODate } from "@/lib/dates";
import { notifyPublished } from "@/lib/push";

type Result = { ok: true; info?: string } | { error: string };
const TIME = /^\d{2}:\d{2}$/;

function done(): Result {
  revalidatePath("/admin/orario");
  return { ok: true };
}

export async function createSession(
  day: string,
  courtId: number,
  start: string,
  end: string,
  kind: "training" | "blocked" = "training",
): Promise<Result> {
  if (!isISODate(day) || !courtId || !TIME.test(start) || !TIME.test(end)) return { error: "Dati non validi" };
  if (start >= end) return { error: "L'ora di fine deve essere dopo l'inizio" };
  if (kind !== "training" && kind !== "blocked") return { error: "Tipo non valido" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .insert({ day, court_id: courtId, start_time: start, end_time: end, kind });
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

export async function setAthleteNote(sessionId: number, athleteId: string, note: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("session_athletes")
    .update({ note: note.trim().slice(0, 40) || null })
    .match({ session_id: sessionId, athlete_id: athleteId });
  return error ? { error: "Nota non salvata" } : done();
}

function plusMinutes(t: string, min: number) {
  const [h, m] = t.split(":").map(Number);
  const tot = Math.min(h * 60 + m + min, 23 * 60 + 59);
  return `${String(Math.floor(tot / 60)).padStart(2, "0")}:${String(tot % 60).padStart(2, "0")}`;
}

/** Crea le fasce standard su tutti i campi attivi (salta quelle già presenti). */
export async function createStandardGrid(day: string): Promise<Result> {
  if (!isISODate(day)) return { error: "Data non valida" };
  const supabase = await createClient();
  const [{ data: settings }, { data: courts }, { data: existing }] = await Promise.all([
    supabase.from("settings").select("standard_starts, session_minutes").eq("id", 1).single(),
    supabase.from("courts").select("id").eq("active", true),
    supabase.from("sessions").select("court_id, start_time").eq("day", day),
  ]);
  if (!settings || !courts?.length) return { error: "Nessun campo attivo" };
  const have = new Set((existing ?? []).map((s) => `${s.court_id}|${String(s.start_time).slice(0, 5)}`));
  const rows = courts.flatMap((c) =>
    (settings.standard_starts as string[])
      .filter((t) => !have.has(`${c.id}|${t}`))
      .map((t) => ({
        day,
        court_id: c.id,
        start_time: t,
        end_time: plusMinutes(t, settings.session_minutes),
        kind: "training",
      })),
  );
  if (!rows.length) return { error: "Le fasce standard ci sono già" };
  const { error } = await supabase.from("sessions").insert(rows);
  return error ? { error: "Creazione non riuscita: " + error.message } : done();
}

/** Elimina le sessioni vuote (senza atleti) di un giorno, dopo aver composto l'orario. */
export async function deleteEmptySessions(day: string): Promise<Result> {
  if (!isISODate(day)) return { error: "Data non valida" };
  const supabase = await createClient();
  const { data } = await supabase
    .from("sessions")
    .select("id, session_athletes(athlete_id)")
    .eq("day", day)
    .eq("kind", "training");
  const empty = (data ?? []).filter((s) => !(s.session_athletes as unknown[])?.length).map((s) => s.id);
  if (!empty.length) return { error: "Non ci sono sessioni vuote" };
  const { error } = await supabase.from("sessions").delete().in("id", empty);
  return error ? { error: "Eliminazione non riuscita" } : done();
}

/** Copia campi e orari delle sessioni (senza atleti) da un altro giorno. */
export async function copyStructure(fromDay: string, toDay: string, withCoaches: boolean): Promise<Result> {
  if (!isISODate(fromDay) || !isISODate(toDay) || fromDay === toDay) return { error: "Date non valide" };
  const supabase = await createClient();
  const { data: src, error } = await supabase
    .from("sessions")
    .select("id, kind, court_id, start_time, end_time, label, session_coaches(coach_id)")
    .eq("day", fromDay);
  if (error) return { error: "Lettura non riuscita" };
  if (!src?.length) return { error: "In quel giorno non ci sono sessioni" };

  for (const s of src) {
    const { data: created, error: e } = await supabase
      .from("sessions")
      .insert({ day: toDay, kind: s.kind, court_id: s.court_id, start_time: s.start_time, end_time: s.end_time, label: s.label })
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
  const { data: before } = await supabase.from("training_days").select("published_at").eq("day", day).maybeSingle();
  const { error } = await supabase.rpc("publish_day", { d: day });
  if (error) return { error: error.message };
  revalidatePath("/orario");
  revalidatePath("/admin/orario");

  const update = Boolean(before?.published_at);
  const res = await notifyPublished(
    supabase,
    day,
    update ? "Orario aggiornato" : "Orario pubblicato",
    `${update ? "È cambiato l'orario" : "È uscito l'orario"} di ${formatDay(day)}. Tocca per vederlo.`,
  );
  const info =
    "skipped" in res
      ? "Orario pubblicato ✓ (notifiche non ancora configurate)"
      : `Orario pubblicato ✓ Notifica inviata a ${res.sent} dispositiv${res.sent === 1 ? "o" : "i"}.`;
  return { ok: true, info };
}

export async function unpublishDay(day: string): Promise<Result> {
  if (!isISODate(day)) return { error: "Data non valida" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("unpublish_day", { d: day });
  if (error) return { error: error.message };
  revalidatePath("/orario");
  return done();
}
