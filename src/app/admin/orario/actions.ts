"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { formatDay, isISODate } from "@/lib/dates";
import { notifyPublished } from "@/lib/push";
import { readSlotSets, type TimeSlot } from "@/lib/slot-sets";
import { isPastDay } from "@/lib/training-days";

type Result = { ok: true; info?: string } | { error: string };
const TIME = /^\d{2}:\d{2}$/;

const PAST = "Le giornate passate non sono modificabili";

const GONE = "Questa sessione non c'è più: ricarica la pagina";

/** true se la sessione appartiene a un giorno passato (o non esiste) */
async function locked(supabase: Awaited<ReturnType<typeof createClient>>, sessionId: number) {
  const { data } = await supabase.from("sessions").select("day").eq("id", sessionId).maybeSingle();
  return !data || isPastDay(data.day as string);
}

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
  const t = await getT();
  if (!isISODate(day) || !courtId || !TIME.test(start) || !TIME.test(end)) return { error: t("Dati non validi") };
  if (start >= end) return { error: t("L'ora di fine deve essere dopo l'inizio") };
  if (kind !== "training" && kind !== "blocked") return { error: t("Tipo non valido") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .insert({ day, court_id: courtId, start_time: start, end_time: end, kind });
  return error ? { error: t("Impossibile creare la sessione: {error}", { error: error.message }) } : done();
}

export async function updateSession(id: number, start: string, end: string, label: string): Promise<Result> {
  const t = await getT();
  if (!id || !TIME.test(start) || !TIME.test(end)) return { error: t("Dati non validi") };
  if (start >= end) return { error: t("L'ora di fine deve essere dopo l'inizio") };
  const supabase = await createClient();
  if (await locked(supabase, id)) return { error: t(PAST) };
  const { error } = await supabase
    .from("sessions")
    .update({ start_time: start, end_time: end, label: label.trim() || null })
    .eq("id", id);
  return error ? { error: t("Modifica non riuscita: {error}", { error: error.message }) } : done();
}

export async function deleteSession(id: number): Promise<Result> {
  const t = await getT();
  const supabase = await createClient();
  if (await locked(supabase, id)) return { error: t(PAST) };
  const { error } = await supabase.from("sessions").delete().eq("id", id);
  return error ? { error: t("Eliminazione non riuscita") } : done();
}

type Place = { court_id: number; start_time: string; end_time: string };

/** Porta una sessione, con atleti, note e allenatori, in un posto libero dello stesso giorno. */
export async function moveSession(id: number, courtId: number, start: string, end: string): Promise<Result> {
  const t = await getT();
  if (!id || !courtId || !TIME.test(start) || !TIME.test(end) || start >= end) return { error: t("Dati non validi") };
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select("day").eq("id", id).maybeSingle();
  if (!session) return { error: t(GONE) };
  if (isPastDay(session.day as string)) return { error: t(PAST) };
  const { data: taken, error: e } = await supabase
    .from("sessions")
    .select("id")
    .eq("day", session.day)
    .eq("court_id", courtId)
    .neq("id", id)
    .lt("start_time", end)
    .gt("end_time", start)
    .limit(1);
  if (e) return { error: t("Operazione non riuscita") };
  if (taken.length) return { error: t("Quel posto non è più libero: ricarica la pagina") };
  const place: Place = { court_id: courtId, start_time: start, end_time: end };
  const { error } = await supabase.from("sessions").update(place).eq("id", id);
  return error ? { error: t("Operazione non riuscita") } : done();
}

/** Scambia campo e orario di due sessioni dello stesso giorno: ognuna porta con sé atleti, note e allenatori. */
export async function swapSessions(idA: number, idB: number): Promise<Result> {
  const t = await getT();
  if (!idA || !idB || idA === idB) return { error: t("Dati non validi") };
  const supabase = await createClient();
  const { data } = await supabase
    .from("sessions")
    .select("id, day, kind, court_id, start_time, end_time")
    .in("id", [idA, idB]);
  const a = data?.find((s) => s.id === idA);
  const b = data?.find((s) => s.id === idB);
  if (!a || !b) return { error: t(GONE) };
  if (a.day !== b.day || a.kind !== "training" || b.kind !== "training") return { error: t("Dati non validi") };
  if (isPastDay(a.day as string)) return { error: t(PAST) };
  const place = (s: Place): Place => ({ court_id: s.court_id, start_time: s.start_time, end_time: s.end_time });
  const { error } = await supabase.from("sessions").update(place(b)).eq("id", idA);
  if (error) return { error: t("Operazione non riuscita") };
  const { error: e } = await supabase.from("sessions").update(place(a)).eq("id", idB);
  if (e) {
    // a metà scambio le due sessioni sarebbero nello stesso posto: si torna com'era
    await supabase.from("sessions").update(place(a)).eq("id", idA);
    return { error: t("Operazione non riuscita") };
  }
  return done();
}

export async function assignAthlete(sessionId: number, athleteId: string, on: boolean): Promise<Result> {
  const t = await getT();
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const { error } = on
    ? await supabase.from("session_athletes").insert({ session_id: sessionId, athlete_id: athleteId })
    : await supabase.from("session_athletes").delete().match({ session_id: sessionId, athlete_id: athleteId });
  if (error && !/duplicate/i.test(error.message)) return { error: t("Operazione non riuscita") };
  return done();
}

/** Aggiunge alla sessione chi viene per un solo allenamento, senza account. */
export async function addGuest(sessionId: number, name: string, level: string): Promise<Result> {
  const t = await getT();
  const guest = name.trim().slice(0, 60).trim();
  if (!guest) return { error: t("Scrivi il nome dell'ospite") };
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const { error } = await supabase
    .from("session_guests")
    .insert({ session_id: sessionId, name: guest, level: level.trim().slice(0, 30).trim() || null });
  return error ? { error: t("Operazione non riuscita") } : done();
}

export async function removeGuest(sessionId: number, guestId: number): Promise<Result> {
  const t = await getT();
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const { error } = await supabase.from("session_guests").delete().match({ id: guestId, session_id: sessionId });
  return error ? { error: t("Operazione non riuscita") } : done();
}

export async function assignCoach(sessionId: number, coachId: string, on: boolean): Promise<Result> {
  const t = await getT();
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const { error } = on
    ? await supabase.from("session_coaches").insert({ session_id: sessionId, coach_id: coachId })
    : await supabase.from("session_coaches").delete().match({ session_id: sessionId, coach_id: coachId });
  if (error && !/duplicate/i.test(error.message)) return { error: t("Operazione non riuscita") };
  return done();
}

export async function setAthleteNote(sessionId: number, athleteId: string, note: string): Promise<Result> {
  const t = await getT();
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const { error } = await supabase
    .from("session_athletes")
    .update({ note: note.trim().slice(0, 40) || null })
    .match({ session_id: sessionId, athlete_id: athleteId });
  return error ? { error: t("Nota non salvata") } : done();
}

/** Crea un gruppo di fasce standard su tutti i campi attivi (salta gli orari in cui il campo ha già una sessione). */
export async function createStandardGrid(day: string, setId: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day)) return { error: t("Data non valida") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const [{ data: settings }, { data: courts }, { data: existing }] = await Promise.all([
    supabase.from("settings").select("standard_slots, slot_sets").eq("id", 1).single(),
    supabase.from("courts").select("id").eq("active", true),
    supabase.from("sessions").select("court_id, start_time, end_time").eq("day", day),
  ]);
  if (!courts?.length) return { error: t("Nessun campo attivo") };
  const sets = readSlotSets(settings, t("Fasce standard"));
  if (!sets.length) return { error: t("Imposta prima le fasce standard in Impostazioni") };
  const set = sets.find((s) => s.id === setId);
  if (!set) return { error: t("Questo gruppo di fasce non c'è più: ricarica la pagina") };
  const taken = (courtId: number, f: TimeSlot) =>
    (existing ?? []).some(
      (s) =>
        s.court_id === courtId && String(s.start_time).slice(0, 5) < f.end && f.start < String(s.end_time).slice(0, 5),
    );
  const rows = courts.flatMap((c) =>
    set.slots
      .filter((f) => !taken(c.id, f))
      .map((f) => ({ day, court_id: c.id, start_time: f.start, end_time: f.end, kind: "training" })),
  );
  if (!rows.length) return { error: t("Nessuna fascia creata: in quegli orari i campi hanno già una sessione") };
  const { error } = await supabase.from("sessions").insert(rows);
  if (error) return { error: t("Creazione non riuscita: {error}", { error: error.message }) };
  done();
  const skipped = courts.length * set.slots.length - rows.length;
  return {
    ok: true,
    info: skipped
      ? t("Fasce create: {name}. Saltate {n} perché il campo aveva già una sessione in quell'orario.", { name: set.name, n: skipped })
      : t("Fasce create: {name}", { name: set.name }),
  };
}

/** Elimina le sessioni vuote (senza atleti né ospiti) di un giorno, dopo aver composto l'orario. */
export async function deleteEmptySessions(day: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day)) return { error: t("Data non valida") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const { data, error: e } = await supabase
    .from("sessions")
    .select("id, session_athletes(athlete_id), session_guests(id)")
    .eq("day", day)
    .eq("kind", "training");
  if (e) return { error: t("Lettura non riuscita") };
  const empty = data.filter((s) => !s.session_athletes.length && !s.session_guests.length).map((s) => s.id);
  if (!empty.length) return { error: t("Non ci sono sessioni vuote") };
  const { error } = await supabase.from("sessions").delete().in("id", empty);
  return error ? { error: t("Eliminazione non riuscita") } : done();
}

/** Copia campi e orari delle sessioni (senza atleti) da un altro giorno. */
export async function copyStructure(fromDay: string, toDay: string, withCoaches: boolean): Promise<Result> {
  const t = await getT();
  if (!isISODate(fromDay) || !isISODate(toDay) || fromDay === toDay) return { error: t("Date non valide") };
  if (isPastDay(toDay)) return { error: t(PAST) };
  const supabase = await createClient();
  const { data: src, error } = await supabase
    .from("sessions")
    .select("id, kind, court_id, start_time, end_time, label, session_coaches(coach_id)")
    .eq("day", fromDay);
  if (error) return { error: t("Lettura non riuscita") };
  if (!src?.length) return { error: t("In quel giorno non ci sono sessioni") };

  for (const s of src) {
    const { data: created, error: e } = await supabase
      .from("sessions")
      .insert({ day: toDay, kind: s.kind, court_id: s.court_id, start_time: s.start_time, end_time: s.end_time, label: s.label })
      .select("id")
      .single();
    if (e || !created) return { error: t("Copia interrotta: {error}", { error: e?.message ?? "" }) };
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
  const t = await getT();
  if (!isISODate(day)) return { error: t("Data non valida") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const { data: before } = await supabase.from("training_days").select("published_at").eq("day", day).maybeSingle();
  const { error } = await supabase.rpc("publish_day", { d: day });
  if (error) return { error: translateKnown(t, error.message) };
  revalidatePath("/orario");
  revalidatePath("/admin/orario");

  const update = Boolean(before?.published_at);
  const res = await notifyPublished(supabase, day, (t, lang) => ({
    title: t(update ? "Orario aggiornato" : "Orario pubblicato"),
    body: t(
      update ? "È cambiato l'orario di {day}. Tocca per vederlo." : "È uscito l'orario di {day}. Tocca per vederlo.",
      { day: formatDay(day, lang) },
    ),
    url: `/orario?giorno=${day}`,
  }));
  const info =
    "skipped" in res
      ? t("Orario pubblicato ✓ (notifiche non ancora configurate)")
      : t(
          res.sent === 1
            ? "Orario pubblicato ✓ Notifica inviata a 1 dispositivo."
            : "Orario pubblicato ✓ Notifica inviata a {n} dispositivi.",
          { n: res.sent },
        );
  return { ok: true, info };
}

export async function unpublishDay(day: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day)) return { error: t("Data non valida") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("unpublish_day", { d: day });
  if (error) return { error: translateKnown(t, error.message) };
  revalidatePath("/orario");
  return done();
}

/**
 * Elimina del tutto l'orario di un giorno passato: versione pubblicata e sessioni.
 * Disponibilità, assenze e richieste degli atleti restano.
 */
export async function deletePastSchedule(day: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day)) return { error: t("Data non valida") };
  if (!isPastDay(day)) return { error: t("Si può eliminare solo l'orario di una giornata passata") };
  const supabase = await createClient();
  // prima il ritiro: controlla che sia un admin e, se il passo dopo fallisce, si può riprovare
  const { error } = await supabase.rpc("unpublish_day", { d: day });
  if (error) return { error: translateKnown(t, error.message) };
  revalidatePath("/orario");
  revalidatePath("/admin/statistiche", "layout");
  const { error: e } = await supabase.from("sessions").delete().eq("day", day);
  if (e) {
    revalidatePath("/admin/orario");
    return { error: t("Eliminazione non riuscita") };
  }
  return done();
}
