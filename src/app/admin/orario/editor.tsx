"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useLang, useT } from "@/components/lang";
import { GuestTag } from "@/components/guest-tag";
import { StageTag } from "@/components/stage-tag";
import { addDays, formatDay, formatDeadline } from "@/lib/dates";
import type { StaffAbsence } from "@/lib/coach-absences";
import { analyze, overlaps, type DraftSession, type PoolAthlete } from "@/lib/schedule";
import { SLOTS, slotOf, timePrefText, type Court, type PublishedSession, type Slot } from "@/lib/types";
import { limitsText } from "@/lib/court-limits";
import { slotsText, type SlotSet } from "@/lib/slot-sets";
import { surfaceColor, surfaceName, type SurfaceInfo } from "@/lib/surfaces";
import { CancelledTag } from "@/components/cancelled-tag";
import { GuestForm } from "../guest-form";
import { RainPanel } from "./rain-panel";
import { useCourtZoom, ZoomControl } from "./zoom";
import { discardProposal, proposeDay } from "./propose-actions";
import { DraftNotice, ProposePanel, saveDraft, useDraft } from "./propose-panel";
import {
  addAthletes,
  assignCoach,
  copyStructure,
  createSession,
  createStandardGrid,
  deleteEmptySessions,
  deletePastSchedule,
  deleteSession,
  moveAthlete,
  moveSession,
  publishDay,
  removeAthlete,
  restoreSessions,
  setAthleteNote,
  swapSessions,
  unpublishDay,
  updateSession,
} from "./actions";

type Person = { id: string; name: string };
const MOVE_BUTTON =
  "w-full rounded-lg border border-dashed border-gold-600 bg-gold-100 py-1.5 text-xs font-medium text-brand-900 hover:bg-gold-200 disabled:opacity-50";
/** sessioni in cui un atleta è inserito nella settimana (`today`: solo nel giorno aperto) e il suo massimo */
type Weekly = { n: number; max: number; today: number };
type Result = { ok: true; info?: string } | { error: string };

function addMinutes(t: string, min: number) {
  const [h, m] = t.split(":").map(Number);
  const tot = Math.min(h * 60 + m + min, 23 * 60 + 59);
  return `${String(Math.floor(tot / 60)).padStart(2, "0")}:${String(tot % 60).padStart(2, "0")}`;
}

export function Editor({
  day,
  courts,
  surfaces,
  sessions: savedSessions,
  published,
  athletes,
  coaches,
  coachAbsences,
  publishedAt,
  upToDate,
  slotSets,
  pendingRequests = 0,
  readOnly = false,
  canDelete,
  canPropose,
  usualCoaches,
  canEditCourts,
  canSeeAbsences,
}: {
  readOnly?: boolean;
  /** eliminare l'orario di un giorno passato: solo gli admin */
  canDelete: boolean;
  /** "Proponi orario": solo gli admin, perché usa dati che gli altri non possono leggere */
  canPropose: boolean;
  /** allenatori che hanno allenato di recente */
  usualCoaches: string[];
  canEditCourts: boolean;
  /** se può aprire le assenze di tutto lo staff */
  canSeeAbsences: boolean;
  /** richieste in ritardo e di cambio ancora senza risposta per questo giorno */
  pendingRequests?: number;
  day: string;
  courts: Court[];
  surfaces: SurfaceInfo[];
  sessions: DraftSession[];
  /** sessioni dell'orario pubblicato, vuoto se non lo è: è quello che si annulla per pioggia */
  published: PublishedSession[];
  athletes: PoolAthlete[];
  coaches: Person[];
  coachAbsences: StaffAbsence[];
  publishedAt: string | null;
  upToDate: boolean;
  /** gruppi di fasce standard, il principale per primo */
  slotSets: SlotSet[];
}) {
  const t = useT();
  const lang = useLang();
  /** Atleti selezionati. `placed`: già inserito in una sessione da quando è selezionato (resta per l'altra fascia). */
  const [selection, setSelection] = useState<{ id: string; placed: boolean }[]>([]);
  /** Allenatore selezionato: resta tale dopo ogni inserimento, per metterlo in più campi. */
  const [coachId, setCoachId] = useState<string | null>(null);
  /** sessione che si sta spostando: finché c'è, le altre propongono dove metterla */
  const [movingId, setMovingId] = useState<number | null>(null);
  /** atleta che si sta spostando e la sessione da cui parte */
  const [movingAthlete, setMovingAthlete] = useState<{ id: string; from: number } | null>(null);
  const courtNames = useRef<HTMLDivElement>(null);
  const courtColumns = useRef<HTMLDivElement>(null);
  const zoom = useCourtZoom();
  // cambiando grandezza i nomi restano sopra ai loro campi
  useEffect(() => {
    if (courtNames.current && courtColumns.current) courtNames.current.scrollLeft = courtColumns.current.scrollLeft;
  }, [zoom]);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [rainOpen, setRainOpen] = useState(false);
  const [proposeOpen, setProposeOpen] = useState(false);
  const savedDraft = useDraft(day);
  // l'allenatore si vede subito nella sessione, così si passa al campo dopo senza aspettare il salvataggio
  const [sessions, showCoach] = useOptimistic(savedSessions, (cur, add: { sessionId: number; coachId: string }) =>
    cur.map((s) => (s.id === add.sessionId && !s.coaches.includes(add.coachId) ? { ...s, coaches: [...s.coaches, add.coachId] } : s)),
  );

  const run = (fn: () => Promise<Result>, ok?: string, onSuccess?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if ("error" in res) return setMessage({ kind: "error", text: res.error });
      setMessage(res.info || ok ? { kind: "ok", text: res.info ?? ok! } : null);
      onSuccess?.();
    });

  const courtMap = useMemo(() => new Map(courts.map((c) => [c.id, c])), [courts]);
  const athleteMap = useMemo(() => new Map(athletes.map((a) => [a.id, a])), [athletes]);
  const names = useMemo(
    () => new Map([...athletes.map((a) => [a.id, a.name] as const), ...coaches.map((c) => [c.id, c.name] as const)]),
    [athletes, coaches],
  );
  const absentCoaches = useMemo(() => new Set(coachAbsences.map((a) => `${a.coach_id}|${a.slot}`)), [coachAbsences]);
  const issues = useMemo(
    () => analyze(sessions, courtMap, athleteMap, names, absentCoaches, surfaces, t),
    [sessions, courtMap, athleteMap, names, absentCoaches, surfaces, t],
  );
  /** allenamenti che si giocano: senza campi occupati e sessioni annullate */
  const playing = useMemo(() => sessions.filter((s) => s.kind === "training" && !s.cancelled), [sessions]);
  const cancelled = sessions.filter((s) => s.cancelled);
  const cancellable = published.filter((s) => s.kind !== "blocked" && !s.cancelled);
  const coachesToReplace = [
    ...new Set(
      playing
        .flatMap((s) => s.coaches.filter((c) => absentCoaches.has(`${c}|${slotOf(s.start)}`))),
    ),
  ].map((id) => names.get(id) ?? "?");
  const absentees = [
    ...new Set(
      playing
        .flatMap((s) => s.athletes.filter((a) => athleteMap.get(a)?.absent?.includes(slotOf(s.start)))),
    ),
  ].map((id) => names.get(id) ?? "?");
  const countTimes = (groups: { times: string[] }[]) => groups.reduce((n, c) => n + c.times.length, 0);
  const noCoachCount = countTimes(issues.noCoach);
  const tooFewCount = countTimes(issues.tooFew);
  const tooManyCount = countTimes(issues.tooMany);
  const toFix = [
    noCoachCount && (noCoachCount === 1 ? t("1 sessione senza allenatore") : t("{n} sessioni senza allenatore", { n: noCoachCount })),
    issues.conflicts.length &&
      (issues.conflicts.length === 1 ? t("1 sovrapposizione") : t("{n} sovrapposizioni", { n: issues.conflicts.length })),
    tooManyCount &&
      (tooManyCount === 1 ? t("1 sessione sopra il massimo di atleti") : t("{n} sessioni sopra il massimo di atleti", { n: tooManyCount })),
  ].filter(Boolean);
  const warningCount = Object.values(issues.athleteWarnings).reduce((n, w) => n + w.length, 0);

  // quante sessioni ha ogni atleta, per fascia
  const assigned = useMemo(() => {
    const m = new Map<string, Record<Slot, number>>();
    for (const s of playing)
      for (const a of s.athletes) {
        const r = m.get(a) ?? { mattina: 0, pomeriggio: 0 };
        r[slotOf(s.start)]++;
        m.set(a, r);
      }
    return m;
  }, [playing]);

  /** sessioni della settimana per chi ha un massimo: gli altri giorni più quelle di oggi, senza le fasce da cui è assente */
  const weekly = useMemo(() => {
    const m = new Map<string, Weekly>();
    for (const a of athletes) {
      if (!a.weekly) continue;
      const today = SLOTS.reduce((n, slot) => n + (a.absent?.includes(slot) ? 0 : (assigned.get(a.id)?.[slot] ?? 0)), 0);
      m.set(a.id, { n: a.weekly.otherDays + today, max: a.weekly.max, today });
    }
    return m;
  }, [athletes, assigned]);
  const overWeekly = athletes.flatMap((a) => {
    const w = weekly.get(a.id);
    return w && w.today > 0 && w.n > w.max ? [{ id: a.id, name: a.name, ...w }] : [];
  });

  const visibleCourts = courts.filter((c) => c.active || sessions.some((s) => s.court_id === c.id));
  const selected = selection.flatMap(({ id }) => athleteMap.get(id) ?? []);
  const selectedIds = new Set(selected.map((a) => a.id));
  const selectedCoach = coaches.find((c) => c.id === coachId) ?? null;
  const moving = sessions.find((s) => s.id === movingId) ?? null;

  // se intanto è stato tolto dalla sessione non c'è più niente da spostare
  const athleteMove =
    movingAthlete && sessions.some((s) => s.id === movingAthlete.from && !s.cancelled && s.athletes.includes(movingAthlete.id))
      ? movingAthlete
      : null;
  const athleteMoveFrom = sessions.find((s) => s.id === athleteMove?.from);

  const select = (id: string) => {
    setMovingId(null);
    setMovingAthlete(null);
    setCoachId(null);
    // chi è rimasto selezionato dopo un inserimento non si mescola con il gruppo nuovo
    setSelection((cur) =>
      cur.some((c) => c.id === id) ? cur.filter((c) => c.id !== id) : [...cur.filter((c) => !c.placed), { id, placed: false }],
    );
  };
  const selectCoach = (id: string) => {
    setMovingId(null);
    setMovingAthlete(null);
    setSelection([]);
    setCoachId((cur) => (cur === id ? null : id));
  };
  const addCoach = (sessionId: number, id: string) =>
    run(() => {
      showCoach({ sessionId, coachId: id });
      return assignCoach(sessionId, id, true);
    });
  const startMove = (id: number) => {
    setSelection([]);
    setCoachId(null);
    setMovingAthlete(null);
    setMovingId((cur) => (cur === id ? null : id));
  };
  const startAthleteMove = (from: number, id: string) => {
    setSelection([]);
    setCoachId(null);
    setMovingId(null);
    setMovingAthlete((cur) => (cur?.id === id && cur.from === from ? null : { id, from }));
  };
  /** Inserisce gli atleti e deseleziona chi ora è in tutte le fasce che ha prenotato. */
  const addSelected = (s: DraftSession, list: PoolAthlete[]) => {
    const ids = new Set(list.map((a) => a.id));
    const done = new Set(
      list
        .filter((a) => SLOTS.every((slot) => !a.slots[slot] || slot === slotOf(s.start) || Boolean(assigned.get(a.id)?.[slot])))
        .map((a) => a.id),
    );
    // subito, così chi viene toccato mentre si salva inizia già un gruppo nuovo
    setSelection((cur) => cur.map((c) => (ids.has(c.id) ? { ...c, placed: true } : c)));
    run(
      () => addAthletes(s.id, [...ids]),
      undefined,
      () => setSelection((cur) => cur.filter((c) => !(c.placed && done.has(c.id)))),
    );
  };
  /** Posti liberi di un campo per la sessione da spostare: la sua stessa ora e le fasce del gruppo principale. */
  const freePlaces = (courtId: number) => {
    if (!moving) return [];
    const others = sessions.filter((s) => s.court_id === courtId && s.id !== moving.id);
    const isCurrent = (p: { start: string; end: string }) =>
      courtId === moving.court_id && p.start === moving.start && p.end === moving.end;
    return [{ start: moving.start, end: moving.end }, ...(slotSets[0]?.slots ?? [])]
      .filter((p, i, all) => all.findIndex((o) => o.start === p.start && o.end === p.end) === i)
      .filter((p) => !isCurrent(p) && !others.some((o) => overlaps(o, p)))
      .sort((a, b) => a.start.localeCompare(b.start));
  };
  const draftable = athletes.some((a) => SLOTS.some((slot) => a.slots[slot] && !a.inactive && !a.absent?.includes(slot) && !assigned.get(a.id)?.[slot]));
  // se tutto ciò che aveva inserito è stato tolto, non c'è più niente da scartare
  const draft =
    savedDraft && savedDraft.people.some(([id, who]) => sessions.some((s) => s.id === id && (savedDraft.created.includes(id) || s.athletes.includes(who))))
      ? savedDraft
      : null;
  const propose = (setId: string, coachIds: string[]) =>
    run(async () => {
      const res = await proposeDay(day, setId, coachIds);
      if ("error" in res) return res;
      saveDraft(res.draft);
      const n = new Set(res.draft.people.map(([id]) => id)).size;
      return { ok: true, info: n === 1 ? t("Bozza pronta: 1 sessione") : t("Bozza pronta: {n} sessioni", { n }) };
    }, undefined, () => setProposeOpen(false));
  const restore = (ids: number[]) => run(() => restoreSessions(day, ids));
  const status = !publishedAt
    ? { text: t("Bozza, non pubblicato"), cls: "bg-stone-200 text-stone-800" }
    : upToDate
      ? { text: t("Pubblicato {when}", { when: formatDeadline(publishedAt, lang) }), cls: "bg-brand-100 text-brand-900" }
      : { text: t("Pubblicato, con modifiche non ancora pubblicate"), cls: "bg-amber-100 text-amber-900" };

  return (
    <div className="space-y-4">
      {/* Intestazione */}
      <div className="flex items-center justify-between gap-2">
        <Link href={`/admin/orario?giorno=${addDays(day, -1)}`} className="btn-secondary">←</Link>
        <div className="text-center">
          <h1 className="text-xl font-semibold capitalize">{t("Orario")} · {formatDay(day, lang)}</h1>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs ${status.cls}`}>{status.text}</span>
          {readOnly && (
            <span className="ml-1 mt-1 inline-block rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-700">
              {t("Giornata passata · sola lettura")}
            </span>
          )}
        </div>
        <Link href={`/admin/orario?giorno=${addDays(day, 1)}`} className="btn-secondary">→</Link>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <form action="/admin/orario" className="flex items-center gap-2">
          <input type="date" name="giorno" defaultValue={day} className="input w-auto py-1" />
          <button className="btn-secondary py-1">{t("Vai")}</button>
        </form>
        {!readOnly && (
        <button
          className="btn"
          disabled={
            pending ||
            !sessions.some((s) => s.kind === "training") ||
            toFix.length > 0 ||
            (Boolean(publishedAt) && upToDate)
          }
          onClick={() => run(() => publishDay(day), t("Orario pubblicato ✓"))}
          title={toFix.length ? t("Risolvi prima i problemi in rosso") : undefined}
        >
          {t(publishedAt ? "Pubblica aggiornamento" : "Pubblica orario")}
        </button>
        )}
        {publishedAt && (
          <Link href={`/orario?giorno=${day}`} className="btn-secondary">{t("Vedi / stampa")}</Link>
        )}
        {!readOnly && cancellable.length > 0 && (
          <button className="btn-secondary" aria-expanded={rainOpen} disabled={pending} onClick={() => setRainOpen((o) => !o)}>
            🌧️ {t("Annulla per pioggia")}
          </button>
        )}
        {publishedAt && !readOnly && (
          <>
            <button
              className="text-xs text-stone-600 underline"
              disabled={pending}
              onClick={() => {
                if (confirm(t("Ritirare l'orario pubblicato? Atleti e allenatori non lo vedranno più."))) run(() => unpublishDay(day));
              }}
            >
              {t("Ritira")}
            </button>
          </>
        )}
        {readOnly && canDelete && (publishedAt || sessions.length > 0) && (
          <button
            className="text-xs text-red-700 underline"
            disabled={pending}
            onClick={() => {
              if (
                confirm(
                  t(
                    "Eliminare definitivamente l'orario di {day}? Nessuno lo vedrà più e i suoi allenamenti usciranno dalle statistiche. Le presenze segnate dagli atleti restano.",
                    { day: formatDay(day, lang) },
                  ),
                )
              )
                run(() => deletePastSchedule(day), t("Orario eliminato"));
            }}
          >
            {t("Elimina orario")}
          </button>
        )}
      </div>

      {message && (
        <div
          className={`fixed inset-x-4 bottom-4 z-40 mx-auto flex max-h-60 max-w-xl overflow-y-auto items-start justify-between gap-2 rounded-lg p-3 text-sm shadow-lg ${
            message.kind === "error" ? "bg-red-50 text-red-800" : "bg-brand-50 text-brand-900"
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} aria-label={t("Chiudi")}>×</button>
        </div>
      )}

      {!readOnly && rainOpen && cancellable.length > 0 && (
        <RainPanel
          day={day}
          sessions={cancellable}
          surfaces={surfaces}
          pending={pending}
          onClose={() => setRainOpen(false)}
          run={run}
        />
      )}

      {cancelled.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <span className="font-medium">
            🌧️ {t(cancelled.length === 1 ? "1 allenamento annullato per pioggia" : "{n} allenamenti annullati per pioggia", { n: cancelled.length })}
          </span>
          {!readOnly && (
            <button
              className="btn-secondary py-1"
              disabled={pending}
              onClick={() => {
                if (confirm(t("Ripristinare tutti gli allenamenti annullati?"))) restore(cancelled.map((s) => s.id));
              }}
            >
              ↩ {t(publishedAt ? "Ripristina tutti e avvisa" : "Ripristina tutti")}
            </button>
          )}
        </div>
      )}

      {!readOnly && pendingRequests > 0 && (
        <Link
          href={`/admin?giorno=${day}`}
          className="block rounded-lg border border-amber-300 bg-amber-50 p-3 text-center text-sm text-amber-900 underline"
        >
          🕐 {t(
            pendingRequests === 1
              ? "1 richiesta degli atleti in attesa di risposta"
              : "{n} richieste degli atleti in attesa di risposta",
            { n: pendingRequests },
          )}
        </Link>
      )}

      {!readOnly && absentees.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center text-sm text-red-900">
          🚫 {t("Hanno comunicato l'assenza ma sono ancora in orario: {names}", { names: absentees.join(", ") })}
        </div>
      )}

      {!readOnly && coachesToReplace.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center text-sm text-red-900">
          🧢 {t("Allenatori assenti ancora in orario, da sostituire: {names}", { names: coachesToReplace.join(", ") })}
        </div>
      )}

      {!readOnly && toFix.length > 0 && (
        <details className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
          <summary className="cursor-pointer">
            <span className="font-medium">{t("Da sistemare prima di pubblicare:")}</span> {toFix.join(" · ")}
          </summary>
          <div className="mt-2 max-h-60 space-y-2 overflow-y-auto text-xs">
            {issues.conflicts.length > 0 && (
              <ul className="ml-4 list-disc">
                {issues.conflicts.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            )}
            {issues.noCoach.length > 0 && (
              <div>
                <div className="font-medium">{t("Senza allenatore")}</div>
                {issues.noCoach.map((c, i) => <div key={i}>{c.court}: {c.times.join(" · ")}</div>)}
              </div>
            )}
            {issues.tooMany.length > 0 && (
              <div>
                <div className="font-medium">{t("Troppi atleti")}</div>
                {issues.tooMany.map((c, i) => <div key={i}>{c.court}: {c.times.join(" · ")}</div>)}
              </div>
            )}
          </div>
        </details>
      )}
      {!readOnly && tooFewCount > 0 && (
        <details className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <summary className="cursor-pointer">
            {tooFewCount === 1 ? t("1 sessione sotto il minimo di atleti") : t("{n} sessioni sotto il minimo di atleti", { n: tooFewCount })}{" "}
            {t("(non blocca la pubblicazione)")}
          </summary>
          <div className="mt-2 max-h-60 overflow-y-auto text-xs">
            {issues.tooFew.map((c, i) => <div key={i}>{c.court}: {c.times.join(" · ")}</div>)}
          </div>
        </details>
      )}
      {!readOnly && overWeekly.length > 0 && (
        <details className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <summary className="cursor-pointer">
            {overWeekly.length === 1
              ? t("1 atleta oltre il massimo di sessioni settimanali")
              : t("{n} atleti oltre il massimo di sessioni settimanali", { n: overWeekly.length })}{" "}
            {t("(non blocca la pubblicazione)")}
          </summary>
          <div className="mt-2 max-h-60 overflow-y-auto text-xs">
            {overWeekly.map((a) => (
              <div key={a.id}>{a.name}: {t("{n} sessioni in settimana, massimo {max}", { n: a.n, max: a.max })}</div>
            ))}
          </div>
        </details>
      )}
      {!readOnly && warningCount > 0 && (
        <p className="text-center text-xs text-amber-800">
          ⚠ {t("{n} preferenze non rispettate (non bloccano la pubblicazione)", { n: warningCount })}
        </p>
      )}

      {!readOnly && draft && canPropose && (
        <DraftNotice
          draft={draft}
          athletes={athleteMap}
          assigned={assigned}
          pending={pending}
          onKeep={() => saveDraft(null)}
          onDiscard={() => {
            if (confirm(t("Scartare la bozza? Le sessioni create dall'app vengono eliminate, anche quelle che hai corretto. Quello che c'era prima resta.")))
              run(() => discardProposal(draft), t("Bozza scartata"), () => saveDraft(null));
          }}
        />
      )}
      {!readOnly && canPropose && proposeOpen && (
        <ProposePanel
          slotSets={slotSets}
          coaches={coaches}
          usual={usualCoaches}
          absences={coachAbsences}
          pending={pending}
          onPropose={propose}
          onClose={() => setProposeOpen(false)}
        />
      )}

      {courts.length === 0 ? (
        <div className="card text-sm">
          {t("Prima di comporre l'orario aggiungi i tuoi campi in")}{" "}
          {canEditCourts ? (
            <Link href="/admin/campi" className="font-medium text-brand-800 underline">{t("Campi")}</Link>
          ) : (
            t("Campi")
          )}
          .
        </div>
      ) : (
        <div className={`grid gap-4 ${readOnly ? "" : "lg:grid-cols-[280px_1fr]"}`}>
          {/* Atleti disponibili e allenatori */}
          {!readOnly && (
            <Pool
              day={day}
              surfaces={surfaces}
              athletes={athletes}
              assigned={assigned}
              weekly={weekly}
              selected={selectedIds}
              onSelect={select}
              coaches={
                <CoachList
                  coaches={coaches}
                  absences={coachAbsences}
                  sessions={playing}
                  link={canSeeAbsences}
                  selected={coachId}
                  onSelect={selectCoach}
                />
              }
            />
          )}

          <div className="min-w-0 space-y-3">
            {readOnly && coaches.length > 0 && <CoachesPanel coaches={coaches} absences={coachAbsences} sessions={playing} link={canSeeAbsences} />}
            {!readOnly && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {canPropose && (
                <button
                  className="btn py-1"
                  aria-expanded={proposeOpen}
                  disabled={pending || !draftable}
                  title={draftable ? undefined : t("Non c'è nessuno da inserire: tutti i disponibili sono già in orario")}
                  onClick={() => setProposeOpen((o) => !o)}
                >
                  ✨ {t("Proponi orario")}
                </button>
              )}
              {slotSets.map((set) => (
                <button
                  key={set.id}
                  className="btn-secondary py-1 text-left"
                  disabled={pending}
                  onClick={() => run(() => createStandardGrid(day, set.id))}
                  title={t("Crea queste sessioni su tutti i campi attivi (le modifichi in Impostazioni)")}
                >
                  <span>
                    ＋ {set.name}
                    <span className="block text-xs font-normal text-stone-500">{slotsText(set.slots, " · ")}</span>
                  </span>
                </button>
              ))}
              {sessions.some((s) => s.kind === "training" && !s.label && !s.athletes.length && !s.coaches.length) && (
                <button
                  className="btn-secondary py-1"
                  disabled={pending}
                  onClick={() => {
                    if (confirm(t("Eliminare le sessioni senza atleti? Quelle con un allenatore o un titolo restano."))) run(() => deleteEmptySessions(day), t("Sessioni vuote eliminate"));
                  }}
                >
                  🧹 {t("Elimina sessioni vuote")}
                </button>
              )}
            </div>
            )}
            {!readOnly && sessions.length === 0 && <CopyStructure day={day} pending={pending} run={run} />}
            {readOnly && sessions.length === 0 && (
              <p className="card text-sm text-stone-600">{t("In questa giornata non è stato composto alcun orario.")}</p>
            )}

            {visibleCourts.length > 0 && <ZoomControl zoom={zoom} />}

            {/* Resta in alto mentre si scorre: chi si sta inserendo o spostando e i nomi dei campi */}
            <div className="sticky top-0 z-10 space-y-2 bg-paper pt-2">
              {selected.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-800 px-3 py-2 text-sm text-white shadow">
                  <span>
                    <strong>{selected.map((a) => a.name).join(", ")}</strong>{" "}
                    {selected.length === 1
                      ? t('selezionato: tocca "＋ Aggiungi" su una sessione')
                      : t('· {n} selezionati: tocca "＋ Aggiungi" su una sessione', { n: selected.length })}
                  </span>
                  <button className="shrink-0 underline" onClick={() => setSelection([])}>{t("Annulla")}</button>
                </div>
              )}
              {selectedCoach && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-800 px-3 py-2 text-sm text-white shadow">
                  <span>
                    🧢 <strong>{selectedCoach.name}</strong> {t("selezionato: tocca il suo nome in tutte le sessioni in cui inserirlo")}
                  </span>
                  <button className="shrink-0 underline" onClick={() => setCoachId(null)}>{t("Fine")}</button>
                </div>
              )}
              {moving && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-800 px-3 py-2 text-sm text-white shadow">
                  <span>
                    <strong>{courtMap.get(moving.court_id)?.name} {moving.start}–{moving.end}</strong>{" "}
                    {t("da spostare: scegli un posto libero o una sessione con cui scambiarla")}
                  </span>
                  <button className="underline" onClick={() => setMovingId(null)}>{t("Annulla")}</button>
                </div>
              )}
              {athleteMove && athleteMoveFrom && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-800 px-3 py-2 text-sm text-white shadow">
                  <span>
                    <strong>{names.get(athleteMove.id) ?? "?"}</strong>{" "}
                    ({courtMap.get(athleteMoveFrom.court_id)?.name} {athleteMoveFrom.start}–{athleteMoveFrom.end}){" "}
                    {t('da spostare: tocca "Sposta qui" sulla sessione giusta')}
                  </span>
                  <button className="shrink-0 underline" onClick={() => setMovingAthlete(null)}>{t("Annulla")}</button>
                </div>
              )}
              <div ref={courtNames} className="flex gap-3 overflow-x-hidden pb-2" style={{ zoom: zoom / 100 }}>
                {visibleCourts.map((court) => (
                  <div key={court.id} className="flex w-64 shrink-0 items-center gap-2 rounded-lg border border-[#e5e5e5] bg-white px-3 py-2 shadow-sm">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: surfaceColor(surfaces, court.surface) }} />
                    <span className="font-semibold">{court.name}</span>
                    <span className="text-xs text-stone-500">
                      {[surfaceName(surfaces, court.surface, t), limitsText(court, t)].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {/* I nomi dei campi stanno fuori da qui per poter restare fissi: seguono lo scorrimento orizzontale */}
            <div
              ref={courtColumns}
              className="flex gap-3 overflow-x-auto pb-2"
              style={{ zoom: zoom / 100 }}
              onScroll={(e) => {
                if (courtNames.current) courtNames.current.scrollLeft = e.currentTarget.scrollLeft;
              }}
            >
              {visibleCourts.map((court) => {
                const list = sessions.filter((s) => s.court_id === court.id).sort((a, b) => a.start.localeCompare(b.start));
                return (
                  <div key={court.id} className="w-64 shrink-0 space-y-2">
                    {list.map((s) => s.cancelled ? (
                      <CancelledCard
                        key={s.id}
                        session={s}
                        names={names}
                        pending={pending}
                        restoreLabel={t(publishedAt ? "Ripristina e avvisa" : "Ripristina")}
                        onRestore={readOnly ? undefined : () => restore([s.id])}
                      />
                    ) : (
                      <SessionCard
                        key={s.id}
                        session={s}
                        names={names}
                        athletes={athleteMap}
                        coach={selectedCoach}
                        coachStatus={
                          absentCoaches.has(`${coachId}|${slotOf(s.start)}`)
                            ? "absent"
                            : playing.some((o) => o.id !== s.id && overlaps(o, s) && o.coaches.some((c) => c === coachId))
                              ? "busy"
                              : "free"
                        }
                        onAddCoach={(id) => addCoach(s.id, id)}
                        selected={selected}
                        onAdd={(list) => addSelected(s, list)}
                        moving={moving}
                        onMove={() => startMove(s.id)}
                        onSwap={() => {
                          if (moving) run(() => swapSessions(moving.id, s.id), t("Sessioni scambiate ✓"), () => setMovingId(null));
                        }}
                        movingAthlete={athleteMove}
                        onMoveAthlete={(id) => startAthleteMove(s.id, id)}
                        onMoveAthleteHere={() => {
                          if (athleteMove)
                            run(
                              () => moveAthlete(athleteMove.from, s.id, athleteMove.id),
                              t("{name} spostato ✓", { name: names.get(athleteMove.id) ?? "?" }),
                              () => setMovingAthlete(null),
                            );
                        }}
                        warnings={issues.athleteWarnings}
                        weekly={weekly}
                        problems={issues.sessionProblems[s.id]}
                        pending={pending}
                        run={run}
                        readOnly={readOnly}
                      />
                    ))}
                    {moving && freePlaces(court.id).map((p) => (
                      <button
                        key={`${p.start}-${p.end}`}
                        className={MOVE_BUTTON}
                        disabled={pending}
                        onClick={() =>
                          run(() => moveSession(moving.id, court.id, p.start, p.end), t("Sessione spostata ✓"), () => setMovingId(null))
                        }
                      >
                        {t("Sposta qui")} · <span className="tabular-nums">{p.start}–{p.end}</span>
                      </button>
                    ))}
                    {!readOnly && !moving && <NewSession
                      defaultStart={list.length ? list[list.length - 1].end : (slotSets[0]?.slots[0]?.start ?? "09:00")}
                      slots={slotSets.flatMap((s) => s.slots)}
                      onCreate={(start, end, kind, label) => run(() => createSession(day, court.id, start, end, kind, label))}
                      pending={pending}
                    />}
                  </div>
                );
              })}
            </div>
            {!readOnly && sessions.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer text-stone-600">{t("Copia campi e orari da un altro giorno")}</summary>
                <div className="mt-2"><CopyStructure day={day} pending={pending} run={run} /></div>
              </details>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Pool({
  day,
  surfaces,
  athletes,
  assigned,
  weekly,
  selected,
  onSelect,
  coaches,
}: {
  day: string;
  surfaces: SurfaceInfo[];
  athletes: PoolAthlete[];
  assigned: Map<string, Record<Slot, number>>;
  weekly: Map<string, Weekly>;
  selected: Set<string>;
  onSelect: (id: string) => void;
  /** contenuto della scheda Allenatori */
  coaches: ReactNode;
}) {
  const t = useT();
  const [view, setView] = useState<"athletes" | "coaches">("athletes");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Slot>("mattina");
  const groups: { slot: Slot; list: PoolAthlete[] }[] = (["mattina", "pomeriggio"] as Slot[]).map((slot) => ({
    slot,
    list: athletes
      .filter((a) => a.slots[slot] && !a.inactive)
      // in ordine alfabetico, con gli ospiti in cima così non si dimenticano
      .sort((a, b) => Number(b.guest ?? false) - Number(a.guest ?? false) || a.name.localeCompare(b.name, "it")),
  }));
  const others = athletes.filter(
    (a) => !a.inactive && !a.slots.mattina && !a.slots.pomeriggio && query && a.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <aside className="card max-h-[80vh] space-y-4 overflow-y-auto lg:sticky lg:top-2">
      <div className="grid grid-cols-2 border-b border-stone-200 text-sm">
        {(["athletes", "coaches"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={`-mb-px border-b-2 pb-2 ${view === v ? "border-gold-600 font-semibold" : "border-transparent text-stone-600"}`}
          >
            {t(v === "athletes" ? "Atleti" : "Allenatori")}
          </button>
        ))}
      </div>
      {view === "coaches" ? coaches : <>
      <div className="grid grid-cols-2 rounded-lg bg-stone-100 p-0.5 text-sm">
        {groups.map(({ slot, list }) => (
          <button
            key={slot}
            type="button"
            onClick={() => setTab(slot)}
            className={`rounded-md py-1.5 capitalize ${tab === slot ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
          >
            {t(slot)} ({list.length})
          </button>
        ))}
      </div>
      {groups.filter((g) => g.slot === tab).map(({ slot, list }) => {
        const todo = list.filter((a) => !(assigned.get(a.id)?.[slot])).length;
        return (
          <div key={slot}>
            <h2 className="mb-2 text-sm font-semibold capitalize">
              {t(slot)} <span className="font-normal text-stone-500">{t("({n}, da assegnare {todo})", { n: list.length, todo })}</span>
            </h2>
            {list.length > 0 && <p className="mb-2 text-xs text-stone-500">{t("Tocca uno o più atleti, poi la sessione in cui inserirli.")}</p>}
            {list.length === 0 && <p className="text-xs text-stone-500">{t("Nessuno disponibile.")}</p>}
            <ul className="space-y-1">
              {list.map((a) => {
                const p = a.slots[slot]!;
                const n = assigned.get(a.id)?.[slot] ?? 0;
                const time = timePrefText(p, t);
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      aria-pressed={selected.has(a.id)}
                      onClick={() => onSelect(a.id)}
                      className={`w-full rounded-lg border px-2 py-1.5 text-left text-sm ${
                        selected.has(a.id)
                          ? "border-brand-800 bg-brand-800 text-white"
                          : n > 0
                            ? "border-stone-200 bg-stone-50 text-stone-500"
                            : "border-stone-300 bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-1">
                        <span className="max-w-full truncate">
                          {n > 0 ? "✓ " : ""}{a.name}
                          {a.stage && <StageTag />}
                          {a.guest && <GuestTag />}
                          {a.late?.includes(slot) && (
                            <span className="ml-1 rounded bg-red-50 px-1 text-xs text-red-800">{t("in ritardo")}</span>
                          )}
                        </span>
                        <span className="shrink-0 text-xs opacity-75">{a.sex ? `${a.sex} · ` : ""}{a.ranking}</span>
                      </div>
                      <WeeklyCount weekly={weekly.get(a.id)} selected={selected.has(a.id)} />
                      {(p.surface !== "indifferente" || time || p.note) && (
                        <div className="mt-0.5 truncate text-xs opacity-80">
                          {[p.surface !== "indifferente" && surfaceName(surfaces, p.surface, t), time && `⏰ ${time}`, p.note && `“${p.note}”`]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <GuestForm key={slot} day={day} slot={slot} />
          </div>
        );
      })}
      <div>
        <h2 className="mb-1 text-sm font-semibold">{t("Altri atleti")}</h2>
        <input
          className="input py-1 text-sm"
          placeholder={t("Cerca per aggiungere chi non ha segnato…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul className="mt-1 space-y-1">
          {others.slice(0, 8).map((a) => (
            <li key={a.id}>
              <button
                type="button"
                aria-pressed={selected.has(a.id)}
                onClick={() => onSelect(a.id)}
                className={`w-full rounded-lg border px-2 py-1 text-left text-sm ${
                  selected.has(a.id) ? "border-brand-800 bg-brand-800 text-white" : "border-dashed border-stone-300"
                }`}
              >
                {a.name} <span className="text-xs opacity-75">{a.ranking}{a.absent && ` · ${t("assente")}`}</span>
                <WeeklyCount weekly={weekly.get(a.id)} selected={selected.has(a.id)} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      </>}
    </aside>
  );
}

/** Quante sessioni ha in settimana chi ha un massimo; in evidenza quando lo ha raggiunto o superato. */
function WeeklyCount({ weekly: w, selected }: { weekly?: Weekly; selected: boolean }) {
  const t = useT();
  if (!w) return null;
  const color = selected ? "" : w.n > w.max ? "font-medium text-red-800" : w.n === w.max ? "font-medium text-amber-800" : "opacity-80";
  return (
    <div className={`mt-0.5 text-xs ${color}`}>
      {w.n > w.max && "⚠ "}
      {t("{n} su {max} in settimana", { n: w.n, max: w.max })}
      {w.n === w.max && ` · ${t("al massimo")}`}
    </div>
  );
}

/** Allenatori da selezionare, con le sessioni che hanno già e le assenze del giorno. */
function CoachList({
  coaches,
  absences,
  sessions,
  link,
  selected,
  onSelect,
}: {
  coaches: Person[];
  absences: StaffAbsence[];
  sessions: DraftSession[];
  link: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  return (
    <div>
      <div className="mb-2 flex items-start justify-between gap-2 text-xs text-stone-500">
        <p>{t("Tocca un allenatore, poi tutte le sessioni in cui inserirlo. Il numero indica quelle che ha già.")}</p>
        {link && <Link href="/assenze" className="shrink-0 underline">{t("Assenze")}</Link>}
      </div>
      <ul className="space-y-1">
        {coaches.map((c) => {
          const missing = absences.filter((a) => a.coach_id === c.id);
          const counts = SLOTS.map((slot) => ({
            slot,
            n: sessions.filter((s) => slotOf(s.start) === slot && s.coaches.includes(c.id)).length,
          }));
          const busy = counts.some(({ n }) => n > 0);
          const on = selected === c.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(c.id)}
                className={`w-full rounded-lg border px-2 py-1.5 text-left text-sm ${
                  on
                    ? "border-brand-800 bg-brand-800 text-white"
                    : busy
                      ? "border-stone-200 bg-stone-50 text-stone-600"
                      : "border-stone-300 bg-white"
                }`}
              >
                <div className="truncate">{busy ? "✓ " : ""}{c.name}</div>
                <div className="text-xs opacity-80">
                  {counts.map(({ slot, n }) => `${t(slot === "mattina" ? "Mattina" : "Pomeriggio")} ${n}`).join(" · ")}
                </div>
                {SLOTS.map((slot) => {
                  const a = missing.find((m) => m.slot === slot);
                  return a && (
                    <div key={slot} className={`text-xs ${on ? "" : "text-red-800"}`}>
                      🚫 {t(slot === "mattina" ? "Mattina" : "Pomeriggio")}: {a.reason ?? t("assente")}
                    </div>
                  );
                })}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Nelle giornate passate: chi c'era e chi mancava, mattina e pomeriggio, con quante sessioni ha avuto ciascuno. */
function CoachesPanel({ coaches, absences, sessions, link }: { coaches: Person[]; absences: StaffAbsence[]; sessions: DraftSession[]; link: boolean }) {
  const t = useT();
  return (
    <section className="card p-3 text-sm">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">{t("Allenatori")}</h2>
        {link && <Link href="/assenze" className="text-xs text-stone-600 underline">{t("Assenze")}</Link>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {SLOTS.map((slot) => {
          const reasons = new Map(absences.filter((a) => a.slot === slot).map((a) => [a.coach_id, a.reason]));
          const present = coaches.filter((c) => !reasons.has(c.id));
          const absent = coaches.filter((c) => reasons.has(c.id));
          const count = (id: string) =>
            sessions.filter((s) => slotOf(s.start) === slot && s.coaches.includes(id)).length;
          return (
            <div key={slot}>
              <div className="text-xs font-medium text-stone-500">
                {t(slot === "mattina" ? "Mattina" : "Pomeriggio")} · {t("{n} disponibili", { n: present.length })}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {present.map((c) => {
                  const n = count(c.id);
                  return (
                    <span key={c.id} className={`rounded px-1.5 py-0.5 text-xs ${n ? "bg-stone-100 text-stone-600" : "bg-gold-100 text-brand-900"}`}>
                      {c.name}{n > 0 && ` · ${n}`}
                    </span>
                  );
                })}
              </div>
              {absent.map((c) => (
                <div key={c.id} className="mt-1 text-xs text-red-800">🚫 {c.name}: {reasons.get(c.id) ?? t("assente")}</div>
              ))}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-stone-500">{t("Il numero indica le sessioni già assegnate; in oro chi non ne ha ancora.")}</p>
    </section>
  );
}

/** Sessione annullata per pioggia: si può solo ripristinare. */
function CancelledCard({
  session: s,
  names,
  pending,
  restoreLabel,
  onRestore,
}: {
  session: DraftSession;
  names: Map<string, string>;
  pending: boolean;
  restoreLabel: string;
  onRestore?: () => void;
}) {
  return (
    <div className="card space-y-2 border-red-200 bg-stone-50 p-3 text-sm text-stone-500">
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold tabular-nums line-through">{s.start}–{s.end}</span>
        <CancelledTag />
      </div>
      {s.label && <div className="text-xs">{s.label}</div>}
      {s.cancelMessage && <div className="text-xs italic">“{s.cancelMessage}”</div>}
      <ul>
        {s.coaches.map((c) => <li key={c}>🧢 {names.get(c) ?? "?"}</li>)}
        {s.athletes.map((a) => <li key={a}>{names.get(a) ?? "?"}</li>)}
      </ul>
      {onRestore && (
        <button className="btn-secondary w-full py-1" disabled={pending} onClick={onRestore}>↩ {restoreLabel}</button>
      )}
    </div>
  );
}

function SessionCard({
  session: s,
  names,
  athletes,
  coach,
  coachStatus,
  onAddCoach,
  selected,
  onAdd,
  moving,
  onMove,
  onSwap,
  movingAthlete,
  onMoveAthlete,
  onMoveAthleteHere,
  warnings,
  weekly,
  problems,
  pending,
  run,
  readOnly = false,
}: {
  readOnly?: boolean;
  session: DraftSession;
  names: Map<string, string>;
  athletes: Map<string, PoolAthlete>;
  /** allenatore selezionato, da proporre se non è già in questa sessione */
  coach: Person | null;
  /** com'è l'allenatore selezionato all'ora di questa sessione: `busy` se è già in un'altra */
  coachStatus: "free" | "busy" | "absent";
  onAddCoach: (id: string) => void;
  selected: PoolAthlete[];
  onAdd: (athletes: PoolAthlete[]) => void;
  /** sessione che si sta spostando, può essere questa */
  moving: DraftSession | null;
  onMove: () => void;
  onSwap: () => void;
  /** atleta che si sta spostando, può essere in questa sessione */
  movingAthlete: { id: string; from: number } | null;
  onMoveAthlete: (id: string) => void;
  onMoveAthleteHere: () => void;
  warnings: Record<string, string[]>;
  weekly: Map<string, Weekly>;
  problems?: { blocking: string[]; warnings: string[] };
  pending: boolean;
  run: (fn: () => Promise<Result>, ok?: string) => void;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(s.start);
  const [end, setEnd] = useState(s.end);
  const [label, setLabel] = useState(s.label ?? "");
  const toAdd = selected.filter((a) => !s.athletes.includes(a.id));
  const hasBlocking = Boolean(problems?.blocking.length);
  const isMoving = moving?.id === s.id;
  // i valori si rileggono a ogni apertura: spostando la sessione gli orari cambiano
  const edit = () => {
    setStart(s.start);
    setEnd(s.end);
    setLabel(s.label ?? "");
    setEditing(true);
  };
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  if (s.kind === "blocked" && !editing)
    return (
      <div className="rounded-xl border border-fuchsia-300 bg-fuchsia-100 p-3 text-sm text-fuchsia-900">
        <div className="flex items-center justify-between">
          <span className="font-semibold tabular-nums">{s.start}–{s.end} · {t("Occupato")}</span>
          {!readOnly && <button className="text-xs underline" onClick={edit}>{t("Modifica")}</button>}
        </div>
        {s.label && <div className="text-xs">{s.label}</div>}
        {problems?.blocking.map((p, i) => <div key={i} className="mt-1 text-xs text-red-700">⛔ {p}</div>)}
      </div>
    );

  return (
    <div className={`card space-y-2 p-3 text-sm ${hasBlocking ? "border-red-300" : ""} ${isMoving ? "ring-2 ring-inset ring-brand-800" : ""}`}>
      {editing ? (
        <div className="space-y-2">
          <div className="flex gap-1">
            <input type="time" className="input py-1" value={start} onChange={(e) => setStart(e.target.value)} />
            <input type="time" className="input py-1" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <input
            className="input py-1"
            placeholder={t(s.kind === "blocked" ? "Motivo (facoltativo)" : "Nota (es. Agonisti U14)")}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              className="btn py-1"
              disabled={pending}
              onClick={() => {
                run(() => updateSession(s.id, start, end, label));
                setEditing(false);
              }}
            >
              {t("Salva")}
            </button>
            <button className="btn-secondary py-1" onClick={() => setEditing(false)}>{t("Annulla")}</button>
            <button
              className="ml-auto text-xs text-red-700 underline"
              onClick={() => {
                if (confirm(t("Eliminare questa sessione?"))) run(() => deleteSession(s.id));
              }}
            >
              {t("Elimina")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-semibold tabular-nums">{s.start}–{s.end}</div>
            {s.label && <div className="text-xs text-stone-600">{s.label}</div>}
          </div>
          {!readOnly && (
            <span className="flex shrink-0 gap-3 text-xs text-stone-500">
              <button className="underline" disabled={pending} onClick={onMove}>{t(isMoving ? "Annulla" : "Sposta")}</button>
              <button className="underline" onClick={edit}>{t("Modifica")}</button>
            </span>
          )}
        </div>
      )}
      {moving && !isMoving && s.kind === "training" && (
        <button className={MOVE_BUTTON} disabled={pending} onClick={onSwap}>
          {s.athletes.length + s.coaches.length > 0 ? `⇄ ${t("Scambia con questa")}` : t("Sposta qui")}
        </button>
      )}

      {problems && (problems.blocking.length > 0 || problems.warnings.length > 0) && (
        <ul className="space-y-0.5 text-xs">
          {problems.blocking.map((p, i) => <li key={`b${i}`} className="text-red-700">⛔ {p}</li>)}
          {problems.warnings.map((p, i) => <li key={`w${i}`} className="text-amber-800">⚠ {p}</li>)}
        </ul>
      )}

      {s.kind === "training" && (
      <>
      {/* Allenatori */}
      <div>
        <div className="text-xs font-medium text-stone-500">{t("Allenatori")}</div>
        <ul>
          {s.coaches.map((c) => (
            <li key={c} className="flex items-center justify-between">
              <span>🧢 {names.get(c) ?? "?"}</span>
              {!readOnly && <button className="text-stone-400 hover:text-red-700" aria-label={t("Togli allenatore")} onClick={() => run(() => assignCoach(s.id, c, false))}>×</button>}
            </li>
          ))}
        </ul>
        {!readOnly && coach && !s.coaches.includes(coach.id) && (
          <button
            className={`mt-1 w-full rounded-lg border border-dashed px-1 py-1 text-xs font-medium ${
              coachStatus === "free"
                ? "border-brand-700 text-brand-800 hover:bg-brand-50"
                : coachStatus === "busy"
                  ? "border-amber-400 text-amber-800 hover:bg-amber-50"
                  : "border-red-300 text-red-800 hover:bg-red-50"
            }`}
            onClick={() => onAddCoach(coach.id)}
          >
            ＋ {coach.name}
            {coachStatus !== "free" && ` · ${t(coachStatus === "busy" ? "già impegnato" : "assente")}`}
          </button>
        )}
      </div>

      {/* Atleti */}
      <div>
        <div className="text-xs font-medium text-stone-500">{t("Atleti")} ({s.athletes.length})</div>
        <ul className="space-y-0.5">
          {s.athletes.map((a) => {
            const load = weekly.get(a);
            const over = load && load.n > load.max && !athletes.get(a)?.absent?.includes(slotOf(s.start));
            const list = [
              ...(warnings[`${s.id}|${a}`] ?? []),
              ...(over ? [t("{n} sessioni in settimana, massimo {max}", { n: load.n, max: load.max })] : []),
            ];
            const w = list.length ? list : null;
            const isMovingAthlete = movingAthlete?.from === s.id && movingAthlete.id === a;
            return (
              <li key={a}>
                <div className={`flex items-center justify-between gap-1 ${isMovingAthlete ? "rounded bg-gold-100 ring-1 ring-gold-600" : ""}`}>
                  <span>
                    {names.get(a) ?? "?"}
                    {athletes.get(a)?.guest && <GuestTag />}
                    {s.notes[a] && <span className="ml-1 rounded bg-stone-100 px-1 text-xs">{s.notes[a]}</span>}
                    {w && <span title={w.join("\n")}> ⚠</span>}
                  </span>
                  {!readOnly && <span className="flex shrink-0 items-center gap-1">
                    <button
                      className={`px-1 ${isMovingAthlete ? "text-brand-900" : "text-stone-400 hover:text-stone-700"}`}
                      title={t("Sposta in un'altra sessione")}
                      aria-label={t("Sposta {name} in un'altra sessione", { name: names.get(a) ?? "?" })}
                      aria-pressed={isMovingAthlete}
                      disabled={pending}
                      onClick={() => onMoveAthlete(a)}
                    >
                      ⇄
                    </button>
                    <button
                      className="text-xs text-stone-400 hover:text-stone-700"
                      title={t("Nota (es. h.10, 1H, 30min)")}
                      onClick={() => {
                        setNoteFor(a);
                        setNoteText(s.notes[a] ?? "");
                      }}
                    >
                      ✎
                    </button>
                    <button className="text-stone-400 hover:text-red-700" aria-label={t("Togli atleta")} onClick={() => run(() => removeAthlete(s.id, a))}>×</button>
                  </span>}
                </div>
                {noteFor === a && (
                  <form
                    className="mt-1 flex gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(() => setAthleteNote(s.id, a, noteText));
                      setNoteFor(null);
                    }}
                  >
                    <input
                      autoFocus
                      className="input py-0.5 text-xs"
                      maxLength={40}
                      placeholder={t("es. h.10, 1H, 30min")}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                    />
                    <button className="btn-secondary px-2 py-0.5 text-xs">OK</button>
                  </form>
                )}
                {w && <div className="text-xs text-amber-800">{w.join(" · ")}</div>}
              </li>
            );
          })}
        </ul>
        {!readOnly && movingAthlete && !s.athletes.includes(movingAthlete.id) && (
          <button className={`mt-1 ${MOVE_BUTTON}`} disabled={pending} onClick={onMoveAthleteHere}>
            {t("Sposta qui")} {names.get(movingAthlete.id) ?? ""}
          </button>
        )}
        {!readOnly && toAdd.length > 0 && (
          <button
            className="mt-1 w-full rounded-lg border border-dashed border-brand-700 py-1 text-xs font-medium text-brand-800 hover:bg-brand-50"
            disabled={pending}
            title={toAdd.map((a) => a.name).join(", ")}
            onClick={() => onAdd(toAdd)}
          >
            ＋ {t("Aggiungi")} {toAdd.length === 1 ? toAdd[0].name : t("{n} atleti", { n: toAdd.length })}
          </button>
        )}
      </div>
      </>
      )}
    </div>
  );
}

function NewSession({
  defaultStart,
  slots,
  onCreate,
  pending,
}: {
  defaultStart: string;
  slots: { start: string; end: string }[];
  onCreate: (start: string, end: string, kind: "training" | "blocked", label: string) => void;
  pending: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"training" | "blocked">("training");
  const [reason, setReason] = useState("");
  const [start, setStart] = useState(defaultStart);
  const endFor = (st: string) => slots.find((s) => s.start === st)?.end ?? addMinutes(st, 90);
  const [end, setEnd] = useState(endFor(defaultStart));
  if (!open)
    return (
      <button
        className="w-full rounded-lg border border-dashed border-stone-300 py-2 text-sm text-stone-600 hover:bg-white"
        onClick={() => {
          setStart(defaultStart);
          setEnd(endFor(defaultStart));
          setKind("training");
          setReason("");
          setOpen(true);
        }}
      >
        ＋ {t("Sessione / occupato")}
      </button>
    );
  return (
    <div className="card space-y-2 p-3 text-sm">
      <div className="grid grid-cols-2 rounded-lg bg-stone-100 p-0.5 text-xs">
        {(["training", "blocked"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`rounded-md py-1 ${kind === k ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
          >
            {t(k === "training" ? "Sessione" : "Campo occupato")}
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        <input
          type="time"
          className="input py-1"
          value={start}
          onChange={(e) => {
            setStart(e.target.value);
            const std = slots.find((s) => s.start === e.target.value);
            if (std) setEnd(std.end);
          }}
        />
        <input type="time" className="input py-1" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      {kind === "blocked" && (
        <input
          className="input py-1"
          placeholder={t("Motivo (facoltativo)")}
          aria-label={t("Motivo (facoltativo)")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      )}
      <div className="flex gap-2">
        <button
          className="btn py-1"
          disabled={pending}
          onClick={() => {
            onCreate(start, end, kind, kind === "blocked" ? reason : "");
            setOpen(false);
          }}
        >
          {t("Crea")}
        </button>
        <button className="btn-secondary py-1" onClick={() => setOpen(false)}>{t("Annulla")}</button>
      </div>
    </div>
  );
}

function CopyStructure({
  day,
  pending,
  run,
}: {
  day: string;
  pending: boolean;
  run: (fn: () => Promise<Result>, ok?: string) => void;
}) {
  const t = useT();
  const [from, setFrom] = useState(addDays(day, -7));
  const [withCoaches, setWithCoaches] = useState(true);
  return (
    <div className="card flex flex-wrap items-center gap-2 text-sm">
      <span>{t("Copia campi e orari da")}</span>
      <input type="date" className="input w-auto py-1" value={from} onChange={(e) => setFrom(e.target.value)} />
      <label className="flex items-center gap-1">
        <input type="checkbox" checked={withCoaches} onChange={(e) => setWithCoaches(e.target.checked)} /> {t("con gli allenatori")}
      </label>
      <button className="btn-secondary py-1" disabled={pending} onClick={() => run(() => copyStructure(from, day, withCoaches), t("Struttura copiata"))}>
        {t("Copia")}
      </button>
    </div>
  );
}
