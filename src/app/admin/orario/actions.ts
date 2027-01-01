"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { guestId } from "@/lib/guests";
import { formatDay, isISODate } from "@/lib/dates";
import { notifyEach, notifyUsers } from "@/lib/notify-users";
import { notifyPublished } from "@/lib/push";
import { CANCEL_MESSAGE_MAX, rainNotice, rainSummary, sessionsByPerson } from "@/lib/rain";
import { readSlotSets, type TimeSlot } from "@/lib/slot-sets";
import { isPastDay } from "@/lib/training-days";
import type { PublishedSession } from "@/lib/types";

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
  label = "",
): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !courtId || !TIME.test(start) || !TIME.test(end)) return { error: t("Dati non validi") };
  if (start >= end) return { error: t("L'ora di fine deve essere dopo l'inizio") };
  if (kind !== "training" && kind !== "blocked") return { error: t("Tipo non valido") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .insert({ day, court_id: courtId, start_time: start, end_time: end, kind, label: label.trim() || null });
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

/** Dove è salvata la presenza in una sessione: gli ospiti hanno una tabella loro. */
function assignment(sessionId: number, athleteId: string): { table: string; row: Record<string, string | number> } {
  const guest = guestId(athleteId);
  return guest === null
    ? { table: "session_athletes", row: { session_id: sessionId, athlete_id: athleteId } }
    : { table: "session_guests", row: { session_id: sessionId, guest_id: guest } };
}

/** Inserisce insieme uno o più atleti e ospiti (vedi guestKey). Chi c'è già resta com'è. */
export async function addAthletes(sessionId: number, ids: string[]): Promise<Result> {
  const t = await getT();
  if (!sessionId || !Array.isArray(ids) || !ids.length || !ids.every((id) => typeof id === "string")) return { error: t("Dati non validi") };
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const rows = new Map<string, Record<string, string | number>[]>();
  for (const id of new Set(ids)) {
    const { table, row } = assignment(sessionId, id);
    rows.set(table, [...(rows.get(table) ?? []), row]);
  }
  const results = await Promise.all(
    [...rows].map(([table, list]) => supabase.from(table).upsert(list, { ignoreDuplicates: true })),
  );
  // anche se una delle due tabelle fallisce, la pagina deve mostrare chi è stato inserito
  const res = done();
  return results.some((r) => r.error) ? { error: t("Operazione non riuscita") } : res;
}

/** Porta un atleta o un ospite (vedi guestKey), con la sua nota, in un'altra sessione dello stesso giorno. */
export async function moveAthlete(fromId: number, toId: number, athleteId: string): Promise<Result> {
  const t = await getT();
  if (!fromId || !toId || fromId === toId || typeof athleteId !== "string") return { error: t("Dati non validi") };
  const supabase = await createClient();
  const from = assignment(fromId, athleteId);
  const to = assignment(toId, athleteId);
  const [{ data: sessions }, { data: current, error: e }] = await Promise.all([
    supabase.from("sessions").select("id, day, kind, cancelled_at").in("id", [fromId, toId]),
    supabase.from(from.table).select("note").match(from.row).maybeSingle(),
  ]);
  const source = sessions?.find((s) => s.id === fromId);
  const target = sessions?.find((s) => s.id === toId);
  if (!source || !target) return { error: t(GONE) };
  if (source.day !== target.day || target.kind !== "training" || target.cancelled_at) return { error: t("Dati non validi") };
  if (isPastDay(source.day as string)) return { error: t(PAST) };
  if (e) return { error: t("Operazione non riuscita") };
  if (!current) return { error: t("L'atleta non è più in questa sessione: ricarica la pagina") };
  // prima si inserisce e poi si toglie: se qualcosa va storto l'atleta non sparisce dall'orario
  const { error } = await supabase.from(to.table).insert({ ...to.row, note: current.note });
  if (error) return { error: t("Operazione non riuscita") };
  const { error: e2 } = await supabase.from(from.table).delete().match(from.row);
  if (e2) {
    await supabase.from(to.table).delete().match(to.row);
    return { error: t("Operazione non riuscita") };
  }
  return done();
}

/** Toglie un atleta o un ospite (vedi guestKey). */
export async function removeAthlete(sessionId: number, athleteId: string): Promise<Result> {
  const t = await getT();
  const supabase = await createClient();
  if (await locked(supabase, sessionId)) return { error: t(PAST) };
  const { table, row } = assignment(sessionId, athleteId);
  const { error } = await supabase.from(table).delete().match(row);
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
  const { table, row } = assignment(sessionId, athleteId);
  const { error } = await supabase
    .from(table)
    .update({ note: note.trim().slice(0, 40) || null })
    .match(row);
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

/**
 * Elimina le sessioni vuote di un giorno, dopo aver composto l'orario.
 * Restano quelle con un allenatore o un titolo: un campo tenuto apposta, per esempio per una lezione privata.
 */
export async function deleteEmptySessions(day: string): Promise<Result> {
  const t = await getT();
  if (!isISODate(day)) return { error: t("Data non valida") };
  if (isPastDay(day)) return { error: t(PAST) };
  const supabase = await createClient();
  const { data, error: e } = await supabase
    .from("sessions")
    .select("id, label, session_athletes(athlete_id), session_guests(guest_id), session_coaches(coach_id)")
    .eq("day", day)
    .eq("kind", "training");
  if (e) return { error: t("Lettura non riuscita") };
  const empty = data
    .filter((s) => !s.label && !s.session_athletes.length && !s.session_guests.length && !s.session_coaches.length)
    .map((s) => s.id);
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

/** Annulla per pioggia allenamenti già pubblicati: restano in orario come annullati e chi c'è viene avvisato. */
export async function cancelSessions(day: string, ids: number[], message: string): Promise<Result> {
  return setCancelled(day, ids, true, String(message ?? "").trim().slice(0, CANCEL_MESSAGE_MAX) || null);
}

export async function restoreSessions(day: string, ids: number[]): Promise<Result> {
  return setCancelled(day, ids, false, null);
}

async function setCancelled(day: string, ids: number[], cancelled: boolean, message: string | null): Promise<Result> {
  const t = await getT();
  if (!isISODate(day) || !Array.isArray(ids) || !ids.length || !ids.every(Number.isInteger)) return { error: t("Dati non validi") };
  const supabase = await createClient();
  // Permessi e controlli sono nel database, che restituisce solo ciò che è cambiato davvero
  const { data, error } = await supabase.rpc("set_sessions_cancelled", {
    d: day,
    p_ids: ids,
    p_cancelled: cancelled,
    p_message: message,
  });
  if (error) return { error: translateKnown(t, error.message) };
  revalidatePath("/orario");
  revalidatePath("/admin/orario");
  const changed = (data ?? []) as PublishedSession[];
  if (!changed.length)
    return cancelled ? { error: t("Questi allenamenti non sono più in orario: ricarica la pagina") } : { ok: true, info: t("Ripristinato ✓") };

  const people = sessionsByPerson(changed);
  const { data: trainers } = await supabase.from("profiles").select("id").eq("role", "trainer").eq("active", true);
  const [reached] = await Promise.all([
    notifyEach([...people.keys()], (id) => (t, lang) => rainNotice(day, people.get(id)!.sessions, cancelled, message, t, lang)),
    notifyUsers((trainers ?? []).map((p) => p.id as string), (t, lang) => rainSummary(day, changed.length, cancelled, t, lang)),
  ]);
  // chi non ha notifiche attive e gli ospiti vanno avvisati a voce
  const missing = [
    ...[...people].filter(([id]) => !reached.has(id)).map(([, p]) => p.name),
    ...changed.flatMap((s) => (s.guests ?? []).map((g) => g.name)),
  ];
  const names = [...new Set(missing)].sort((a, b) => a.localeCompare(b, "it")).join(", ");
  return {
    ok: true,
    info: [
      t(cancelled ? "Allenamenti annullati: {n} ✓" : "Allenamenti ripristinati: {n} ✓", { n: changed.length }),
      names ? t("La notifica non è arrivata a: {names}. Avvisali tu.", { names }) : t("Notifica inviata a tutti."),
    ].join(" "),
  };
}
