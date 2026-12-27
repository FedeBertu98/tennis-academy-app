"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useLang, useT } from "@/components/lang";
import { GuestTag } from "@/components/guest-tag";
import { StageTag } from "@/components/stage-tag";
import { addDays, formatDay, formatDeadline } from "@/lib/dates";
import type { CoachAbsence } from "@/lib/coach-absences";
import { analyze, overlaps, type DraftSession, type PoolAthlete } from "@/lib/schedule";
import { SLOTS, slotOf, timePrefText, type Court, type Slot } from "@/lib/types";
import { limitsText } from "@/lib/court-limits";
import { slotsText, type SlotSet } from "@/lib/slot-sets";
import { surfaceColor, surfaceName, type SurfaceInfo } from "@/lib/surfaces";
import {
  addGuest,
  assignAthlete,
  assignCoach,
  copyStructure,
  createSession,
  createStandardGrid,
  deleteEmptySessions,
  deletePastSchedule,
  deleteSession,
  moveSession,
  publishDay,
  removeGuest,
  setAthleteNote,
  swapSessions,
  unpublishDay,
  updateSession,
} from "./actions";

type Person = { id: string; name: string };
const MOVE_BUTTON =
  "w-full rounded-lg border border-dashed border-gold-600 bg-gold-100 py-1.5 text-xs font-medium text-brand-900 hover:bg-gold-200 disabled:opacity-50";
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
  sessions,
  athletes,
  coaches,
  coachAbsences,
  publishedAt,
  upToDate,
  slotSets,
  pendingRequests = 0,
  readOnly = false,
}: {
  readOnly?: boolean;
  /** richieste in ritardo e di cambio ancora senza risposta per questo giorno */
  pendingRequests?: number;
  day: string;
  courts: Court[];
  surfaces: SurfaceInfo[];
  sessions: DraftSession[];
  athletes: PoolAthlete[];
  coaches: Person[];
  coachAbsences: CoachAbsence[];
  publishedAt: string | null;
  upToDate: boolean;
  /** gruppi di fasce standard, il principale per primo */
  slotSets: SlotSet[];
}) {
  const t = useT();
  const lang = useLang();
  const [selected, setSelected] = useState<string | null>(null);
  /** sessione che si sta spostando: finché c'è, le altre propongono dove metterla */
  const [movingId, setMovingId] = useState<number | null>(null);
  const courtNames = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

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
  const coachesToReplace = [
    ...new Set(
      sessions
        .filter((s) => s.kind === "training")
        .flatMap((s) => s.coaches.filter((c) => absentCoaches.has(`${c}|${slotOf(s.start)}`))),
    ),
  ].map((id) => names.get(id) ?? "?");
  const absentees = [
    ...new Set(
      sessions
        .filter((s) => s.kind === "training")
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
    for (const s of sessions)
      for (const a of s.athletes) {
        if (s.kind !== "training") continue;
        const r = m.get(a) ?? { mattina: 0, pomeriggio: 0 };
        r[slotOf(s.start)]++;
        m.set(a, r);
      }
    return m;
  }, [sessions]);

  const visibleCourts = courts.filter((c) => c.active || sessions.some((s) => s.court_id === c.id));
  const selectedAthlete = selected ? athleteMap.get(selected) : null;
  const moving = sessions.find((s) => s.id === movingId) ?? null;

  const select = (id: string) => {
    setMovingId(null);
    setSelected((cur) => (cur === id ? null : id));
  };
  const startMove = (id: number) => {
    setSelected(null);
    setMovingId((cur) => (cur === id ? null : id));
  };
  /** Inserisce l'atleta e, se ora è in tutte le fasce che ha prenotato, lo deseleziona. */
  const addAthlete = (s: DraftSession, athlete: PoolAthlete) => {
    const count = assigned.get(athlete.id);
    const done = SLOTS.every((slot) => !athlete.slots[slot] || slot === slotOf(s.start) || Boolean(count?.[slot]));
    run(
      () => assignAthlete(s.id, athlete.id, true),
      undefined,
      done ? () => setSelected((cur) => (cur === athlete.id ? null : cur)) : undefined,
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
        {readOnly && (publishedAt || sessions.length > 0) && (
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
          className={`fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl items-start justify-between gap-2 rounded-lg p-3 text-sm shadow-lg ${
            message.kind === "error" ? "bg-red-50 text-red-800" : "bg-brand-50 text-brand-900"
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} aria-label={t("Chiudi")}>×</button>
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
      {!readOnly && warningCount > 0 && (
        <p className="text-center text-xs text-amber-800">
          ⚠ {t("{n} preferenze non rispettate (non bloccano la pubblicazione)", { n: warningCount })}
        </p>
      )}

      {courts.length === 0 ? (
        <div className="card text-sm">
          {t("Prima di comporre l'orario aggiungi i tuoi campi in")}{" "}
          <Link href="/admin/campi" className="font-medium text-brand-800 underline">{t("Campi")}</Link>.
        </div>
      ) : (
        <div className={`grid gap-4 ${readOnly ? "" : "lg:grid-cols-[280px_1fr]"}`}>
          {/* Atleti disponibili */}
          {!readOnly && (
            <Pool
            surfaces={surfaces}
              athletes={athletes}
              assigned={assigned}
              selected={selected}
              onSelect={select}
            />
          )}

          <div className="min-w-0 space-y-3">
            {coaches.length > 0 && <CoachesPanel coaches={coaches} absences={coachAbsences} sessions={sessions} />}
            {!readOnly && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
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
              {sessions.some((s) => s.kind === "training" && s.athletes.length + s.guests.length === 0) && (
                <button
                  className="btn-secondary py-1"
                  disabled={pending}
                  onClick={() => {
                    if (confirm(t("Eliminare tutte le sessioni senza atleti?"))) run(() => deleteEmptySessions(day), t("Sessioni vuote eliminate"));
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

            {/* Resta in alto mentre si scorre: chi si sta inserendo o spostando e i nomi dei campi */}
            <div className="sticky top-0 z-10 space-y-2 bg-paper pt-2">
              {selectedAthlete && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-800 px-3 py-2 text-sm text-white shadow">
                  <span>
                    <strong>{selectedAthlete.name}</strong> {t('selezionato: tocca "＋ Aggiungi" su una sessione')}
                  </span>
                  <button className="underline" onClick={() => setSelected(null)}>{t("Annulla")}</button>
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
              <div ref={courtNames} className="flex gap-3 overflow-x-hidden pb-2">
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
              className="flex gap-3 overflow-x-auto pb-2"
              onScroll={(e) => {
                if (courtNames.current) courtNames.current.scrollLeft = e.currentTarget.scrollLeft;
              }}
            >
              {visibleCourts.map((court) => {
                const list = sessions.filter((s) => s.court_id === court.id).sort((a, b) => a.start.localeCompare(b.start));
                return (
                  <div key={court.id} className="w-64 shrink-0 space-y-2">
                    {list.map((s) => (
                      <SessionCard
                        key={s.id}
                        session={s}
                        names={names}
                        coaches={coaches}
                        absentCoaches={absentCoaches}
                        busyCoaches={
                          new Set(sessions.filter((o) => o.id !== s.id && overlaps(o, s)).flatMap((o) => o.coaches))
                        }
                        selected={selectedAthlete ?? null}
                        onAdd={(athlete) => addAthlete(s, athlete)}
                        moving={moving}
                        onMove={() => startMove(s.id)}
                        onSwap={() => {
                          if (moving) run(() => swapSessions(moving.id, s.id), t("Sessioni scambiate ✓"), () => setMovingId(null));
                        }}
                        warnings={issues.athleteWarnings}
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
                      onCreate={(start, end, kind) => run(() => createSession(day, court.id, start, end, kind))}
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
  surfaces,
  athletes,
  assigned,
  selected,
  onSelect,
}: {
  surfaces: SurfaceInfo[];
  athletes: PoolAthlete[];
  assigned: Map<string, Record<Slot, number>>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Slot>("mattina");
  const groups: { slot: Slot; list: PoolAthlete[] }[] = (["mattina", "pomeriggio"] as Slot[]).map((slot) => ({
    slot,
    list: athletes
      .filter((a) => a.slots[slot] && !a.inactive)
      .sort((a, b) => a.sortKey - b.sortKey || a.name.localeCompare(b.name, "it")),
  }));
  const others = athletes.filter(
    (a) => !a.inactive && !a.slots.mattina && !a.slots.pomeriggio && query && a.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <aside className="card max-h-[80vh] space-y-4 overflow-y-auto lg:sticky lg:top-2">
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
                      onClick={() => onSelect(a.id)}
                      className={`w-full rounded-lg border px-2 py-1.5 text-left text-sm ${
                        selected === a.id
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
                          {a.late?.includes(slot) && (
                            <span className="ml-1 rounded bg-red-50 px-1 text-xs text-red-800">{t("in ritardo")}</span>
                          )}
                        </span>
                        <span className="shrink-0 text-xs opacity-75">{a.sex ? `${a.sex} · ` : ""}{a.ranking}</span>
                      </div>
                      {(p.surface !== "indifferente" || time || p.note) && (
                        <div className="mt-0.5 truncate text-xs opacity-80">
                          {p.surface !== "indifferente" && surfaceName(surfaces, p.surface, t)}
                          {p.surface !== "indifferente" && time && " · "}
                          {time && `⏰ ${time}`}
                          {p.note && ` · “${p.note}”`}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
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
                onClick={() => onSelect(a.id)}
                className={`w-full rounded-lg border px-2 py-1 text-left text-sm ${
                  selected === a.id ? "border-brand-800 bg-brand-800 text-white" : "border-dashed border-stone-300"
                }`}
              >
                {a.name} <span className="text-xs opacity-75">{a.ranking}{a.absent && ` · ${t("assente")}`}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/** Chi c'è e chi manca, mattina e pomeriggio, con quante sessioni ha già ciascuno. */
function CoachesPanel({ coaches, absences, sessions }: { coaches: Person[]; absences: CoachAbsence[]; sessions: DraftSession[] }) {
  const t = useT();
  return (
    <section className="card p-3 text-sm">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">{t("Allenatori")}</h2>
        <Link href="/assenze" className="text-xs text-stone-600 underline">{t("Assenze")}</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {SLOTS.map((slot) => {
          const reasons = new Map(absences.filter((a) => a.slot === slot).map((a) => [a.coach_id, a.reason]));
          const present = coaches.filter((c) => !reasons.has(c.id));
          const absent = coaches.filter((c) => reasons.has(c.id));
          const count = (id: string) =>
            sessions.filter((s) => s.kind === "training" && slotOf(s.start) === slot && s.coaches.includes(id)).length;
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
                <div key={c.id} className="mt-1 text-xs text-red-800">🚫 {c.name}: {reasons.get(c.id)}</div>
              ))}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-stone-500">{t("Il numero indica le sessioni già assegnate; in oro chi non ne ha ancora.")}</p>
    </section>
  );
}

function SessionCard({
  session: s,
  names,
  coaches,
  absentCoaches,
  busyCoaches,
  selected,
  onAdd,
  moving,
  onMove,
  onSwap,
  warnings,
  problems,
  pending,
  run,
  readOnly = false,
}: {
  readOnly?: boolean;
  session: DraftSession;
  names: Map<string, string>;
  coaches: Person[];
  /** `${idAllenatore}|${fascia}` */
  absentCoaches: Set<string>;
  /** allenatori già in un'altra sessione alla stessa ora */
  busyCoaches: Set<string>;
  selected: PoolAthlete | null;
  onAdd: (athlete: PoolAthlete) => void;
  /** sessione che si sta spostando, può essere questa */
  moving: DraftSession | null;
  onMove: () => void;
  onSwap: () => void;
  warnings: Record<string, string[]>;
  problems?: { blocking: string[]; warnings: string[] };
  pending: boolean;
  run: (fn: () => Promise<Result>, ok?: string, onSuccess?: () => void) => void;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(s.start);
  const [end, setEnd] = useState(s.end);
  const [label, setLabel] = useState(s.label ?? "");
  const freeCoaches = coaches.filter((c) => !s.coaches.includes(c.id));
  const isAbsent = (id: string) => absentCoaches.has(`${id}|${slotOf(s.start)}`);
  const coachGroups = [
    { label: t("Liberi"), list: freeCoaches.filter((c) => !isAbsent(c.id) && !busyCoaches.has(c.id)) },
    { label: t("Già impegnati a quest'ora"), list: freeCoaches.filter((c) => !isAbsent(c.id) && busyCoaches.has(c.id)) },
    { label: t("Assenti"), list: freeCoaches.filter((c) => isAbsent(c.id)) },
  ].filter((g) => g.list.length > 0);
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
          {s.athletes.length + s.guests.length + s.coaches.length > 0 ? `⇄ ${t("Scambia con questa")}` : t("Sposta qui")}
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
        {!readOnly && freeCoaches.length > 0 && (
          <select
            className="input mt-1 py-1 text-xs"
            value=""
            disabled={pending}
            onChange={(e) => e.target.value && run(() => assignCoach(s.id, e.target.value, true))}
          >
            <option value="">＋ {t("allenatore…")}</option>
            {coachGroups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </optgroup>
            ))}
          </select>
        )}
      </div>

      {/* Atleti */}
      <div>
        <div className="text-xs font-medium text-stone-500">{t("Atleti")} ({s.athletes.length + s.guests.length})</div>
        <ul className="space-y-0.5">
          {s.athletes.map((a) => {
            const w = warnings[`${s.id}|${a}`];
            return (
              <li key={a}>
                <div className="flex items-center justify-between gap-1">
                  <span>
                    {names.get(a) ?? "?"}
                    {s.notes[a] && <span className="ml-1 rounded bg-stone-100 px-1 text-xs">{s.notes[a]}</span>}
                    {w && <span title={w.join("\n")}> ⚠</span>}
                  </span>
                  {!readOnly && <span className="flex shrink-0 items-center gap-1">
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
                    <button className="text-stone-400 hover:text-red-700" aria-label={t("Togli atleta")} onClick={() => run(() => assignAthlete(s.id, a, false))}>×</button>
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
          {s.guests.map((g) => (
            <li key={`g${g.id}`} className="flex items-center justify-between gap-1">
              <span>
                {g.name}
                <GuestTag />
                {g.level && <span className="ml-1 text-xs text-stone-500">{g.level}</span>}
              </span>
              {!readOnly && (
                <button
                  className="text-stone-400 hover:text-red-700"
                  aria-label={t("Togli ospite")}
                  disabled={pending}
                  onClick={() => run(() => removeGuest(s.id, g.id))}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
        {!readOnly && selected && !s.athletes.includes(selected.id) && (
          <button
            className="mt-1 w-full rounded-lg border border-dashed border-brand-700 py-1 text-xs font-medium text-brand-800 hover:bg-brand-50"
            disabled={pending}
            onClick={() => onAdd(selected)}
          >
            ＋ {t("Aggiungi")} {selected.name}
          </button>
        )}
        {!readOnly && !moving && (
          <GuestForm pending={pending} onAdd={(name, level, onDone) => run(() => addGuest(s.id, name, level), undefined, onDone)} />
        )}
      </div>
      </>
      )}
    </div>
  );
}

/** Aggiunge chi viene per un solo allenamento e non ha un account. */
function GuestForm({
  pending,
  onAdd,
}: {
  pending: boolean;
  onAdd: (name: string, level: string, onDone: () => void) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const close = () => {
    setOpen(false);
    setName("");
    setLevel("");
  };
  if (!open)
    return (
      <button className="mt-1 text-xs text-stone-600 underline" onClick={() => setOpen(true)}>
        ＋ {t("Ospite")}
      </button>
    );
  return (
    <form
      className="mt-1 space-y-1 rounded-lg bg-stone-50 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(name, level, close);
      }}
    >
      <input
        autoFocus
        required
        className="input py-1 text-xs"
        maxLength={60}
        placeholder={t("Nome dell'ospite")}
        aria-label={t("Nome dell'ospite")}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="input py-1 text-xs"
        maxLength={30}
        placeholder={t("Livello (facoltativo)")}
        aria-label={t("Livello (facoltativo)")}
        value={level}
        onChange={(e) => setLevel(e.target.value)}
      />
      <div className="flex gap-2">
        <button className="btn py-1 text-xs" disabled={pending || !name.trim()}>{t("Aggiungi")}</button>
        <button type="button" className="btn-secondary py-1 text-xs" onClick={close}>{t("Annulla")}</button>
      </div>
    </form>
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
  onCreate: (start: string, end: string, kind: "training" | "blocked") => void;
  pending: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"training" | "blocked">("training");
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
      <div className="flex gap-2">
        <button
          className="btn py-1"
          disabled={pending}
          onClick={() => {
            onCreate(start, end, kind);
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
