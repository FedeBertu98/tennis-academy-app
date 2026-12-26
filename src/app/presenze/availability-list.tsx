"use client";

import { Fragment, useCallback, useState, useTransition } from "react";
import { savePreferences, setAvailability } from "./actions";
import { addDays, formatDay, formatDeadline, todayISO } from "@/lib/dates";
import type { Key } from "@/lib/i18n";
import { useLang, useT } from "@/components/lang";
import { useSurfaces } from "@/components/surfaces";
import { preferableSurfaces, surfaceColor, surfaceName } from "@/lib/surfaces";
import { REASON_MAX, type Absence, type ChangeRequest } from "@/lib/late-changes";
import { AbsenceBox } from "./absence";
import { requestChange } from "./change-actions";
import { ChangeStatus } from "./change-status";
import type { LateRequest } from "@/lib/late-requests";
import { LateRequestBox } from "./late-request";
import { Countdown } from "@/components/countdown";
import {
  SLOTS,
  TIME_PREF_LABEL,
  timePrefText,
  type Preferences,
  type Slot,
  type Surface,
  type TimePref,
} from "@/lib/types";

export type DayInfo = {
  day: string;
  deadline: string;
  slots: Slot[];
  /** termine per le richieste in ritardo di ogni fascia (null = non possibili) */
  lateUntil: Record<Slot, string | null>;
  requests: LateRequest[];
  /** fino a quando si può comunicare un'assenza (null = migration 12 non ancora eseguita) */
  absenceUntil: Record<Slot, string | null>;
  absences: Absence[];
  /** richieste di cambio, dalla più recente */
  changes: ChangeRequest[];
  /** fasce in cui l'atleta è nell'orario pubblicato */
  scheduled: Slot[];
};

const SLOT_ICON: Record<Slot, string> = { mattina: "☀️", pomeriggio: "🌇" };
const SLOT_LABEL: Record<Slot, Key> = { mattina: "Mattina", pomeriggio: "Pomeriggio" };

export function AvailabilityList({
  days,
  initial,
}: {
  days: DayInfo[];
  initial: Record<string, Preferences>;
}) {
  const [entries, setEntries] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {error && <p className="sticky top-2 z-10 rounded-lg bg-red-50 p-3 text-sm text-red-800 shadow">{error}</p>}
      {days.map((d) => (
        <DayCard
          key={d.day}
          info={d}
          entries={entries}
          setEntries={setEntries}
          setError={setError}
        />
      ))}
    </div>
  );
}

function DayCard({
  info,
  entries,
  setEntries,
  setError,
}: {
  info: DayInfo;
  entries: Record<string, Preferences>;
  setEntries: React.Dispatch<React.SetStateAction<Record<string, Preferences>>>;
  setError: (e: string | null) => void;
}) {
  const t = useT();
  const lang = useLang();
  const [closed, setClosed] = useState(() => new Date(info.deadline).getTime() <= Date.now());
  const onExpire = useCallback(() => setClosed(true), []);
  const [, startTransition] = useTransition();

  function toggle(slot: Slot) {
    const key = `${info.day}|${slot}`;
    const prev = entries[key];
    const on = !prev;
    const prefs: Preferences = { surface: "indifferente", time_pref: "nessuna", time_from: null, time_to: null, note: null };
    setError(null);
    setEntries((cur) => {
      const next = { ...cur };
      if (on) next[key] = prefs;
      else delete next[key];
      return next;
    });
    startTransition(async () => {
      const res = await setAvailability(info.day, slot, on, prefs);
      if ("error" in res) {
        setError(res.error);
        setEntries((cur) => {
          const next = { ...cur };
          if (prev) next[key] = prev;
          else delete next[key];
          return next;
        });
      }
    });
  }

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-medium capitalize">
          {info.day === todayISO() ? `${t("Oggi")} · ` : info.day === addDays(todayISO(), 1) ? `${t("Domani")} · ` : ""}
          {formatDay(info.day, lang)}
          {info.slots.length === 1 && <span className="ml-1 text-xs font-normal text-stone-500">{t("(solo {slot})", { slot: t(info.slots[0]) })}</span>}
        </div>
        <div className="text-right text-xs">
          <Countdown deadline={info.deadline} onExpire={onExpire} />
          <div className="text-stone-500">{t("entro {when}", { when: formatDeadline(info.deadline, lang) })}</div>
        </div>
      </div>

      <div className={`flex gap-2 ${closed ? "opacity-60" : ""}`}>
        {info.slots.map((slot) => {
          const on = Boolean(entries[`${info.day}|${slot}`]);
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={on}
              disabled={closed}
              onClick={() => toggle(slot)}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed sm:flex-none ${
                on
                  ? "border-brand-700 bg-brand-700 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
              }`}
            >
              {SLOT_ICON[slot]} {t(SLOT_LABEL[slot])} {on ? "✓" : ""}
            </button>
          );
        })}
      </div>

      {SLOTS.map((slot) => {
        const key = `${info.day}|${slot}`;
        const prefs = entries[key];
        if (!prefs) return null;
        return (
          <SlotPreferences
            key={slot}
            day={info.day}
            slot={slot}
            prefs={prefs}
            closed={closed}
            otherSlot={info.slots.find((s) => s !== slot && !entries[`${info.day}|${s}`])}
            changeUntil={info.absenceUntil[slot] && info.lateUntil[slot]}
            onSaved={(p) => setEntries((cur) => ({ ...cur, [key]: p }))}
          />
        );
      })}

      {closed &&
        info.slots.map((slot) => {
          const key = `${info.day}|${slot}`;
          const present = Boolean(entries[key]);
          const change = info.changes.find((c) => c.slot === slot);
          return (
            <Fragment key={slot}>
              {change && (present || (change.status === "accepted" && change.new_slot !== slot)) && <ChangeStatus request={change} />}
              <AbsenceBox
                day={info.day}
                slot={slot}
                until={info.absenceUntil[slot]}
                absence={present ? undefined : info.absences.find((a) => a.slot === slot)}
                expected={present || info.scheduled.includes(slot)}
                onDeclared={() =>
                  setEntries((cur) => {
                    const next = { ...cur };
                    delete next[key];
                    return next;
                  })
                }
              />
              <LateRequestBox
                day={info.day}
                slot={slot}
                closesAt={info.lateUntil[slot]}
                request={info.requests.find((r) => r.slot === slot)}
                present={present}
              />
            </Fragment>
          );
        })}
    </div>
  );
}

function SlotPreferences({
  day,
  slot,
  prefs,
  closed,
  otherSlot,
  changeUntil,
  onSaved,
}: {
  day: string;
  slot: Slot;
  prefs: Preferences;
  closed: boolean;
  /** l'altra fascia del giorno, se l'atleta può chiedere di spostarsi lì */
  otherSlot?: Slot;
  /** dopo la scadenza, fino a quando si può chiedere un cambio (null = non si può) */
  changeUntil: string | null;
  onSaved: (p: Preferences) => void;
}) {
  const t = useT();
  const { surfaces, offered } = useSurfaces();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(prefs);
  const [newSlot, setNewSlot] = useState(slot);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timeText = timePrefText(prefs, t);
  const [changeable] = useState(() => changeUntil !== null && Date.now() < new Date(changeUntil).getTime());

  function quickSurface(surface: Surface) {
    if (surface === prefs.surface) return;
    const next = { ...prefs, surface };
    onSaved(next);
    startTransition(async () => {
      setError(null);
      const res = await savePreferences(day, slot, next);
      if ("error" in res) {
        setError(res.error);
        onSaved(prefs);
      }
    });
  }

  if (!editing) {
    return (
      <div className="space-y-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium capitalize text-stone-700">{t(slot)} · {t("superficie")}:</span>
          {preferableSurfaces(offered, prefs.surface).map((s) => (
            <button
              key={s}
              type="button"
              disabled={closed}
              aria-pressed={prefs.surface === s}
              onClick={() => quickSurface(s)}
              className={`rounded-full border px-2.5 py-0.5 text-xs disabled:cursor-not-allowed ${
                prefs.surface === s ? "border-stone-600 bg-stone-600 text-white" : "border-stone-300 bg-white text-stone-700"
              }`}
              style={
                prefs.surface === s && s !== "indifferente"
                  ? { backgroundColor: surfaceColor(surfaces, s), borderColor: surfaceColor(surfaces, s) }
                  : undefined
              }
            >
              {surfaceName(surfaces, s, t)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-stone-600">
            {timeText ? <>⏰ {timeText}</> : t("Nessuna esigenza di orario")}
            {prefs.note && <> · “{prefs.note}”</>}
          </span>
          {(!closed || changeable) && (
            <button
              type="button"
              className="text-xs font-medium text-brand-800 underline"
              onClick={() => {
                setDraft(prefs);
                setNewSlot(slot);
                setReason("");
                setError(null);
                setEditing(true);
              }}
            >
              {t(closed ? "Chiedi un cambio" : "Orario e note")}
            </button>
          )}
        </div>
        {error && <p className="text-red-700">{error}</p>}
      </div>
    );
  }

  const set = (patch: Partial<Preferences>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
      <div className="font-medium capitalize">{t("Preferenze {slot}", { slot: t(slot) })}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        {closed && otherSlot && (
          <div>
            <label className="label" htmlFor={`change-slot-${day}-${slot}`}>{t("Sessione")}</label>
            <select
              id={`change-slot-${day}-${slot}`}
              className="input capitalize"
              value={newSlot}
              onChange={(e) => setNewSlot(e.target.value as Slot)}
            >
              {SLOTS.filter((s) => s === slot || s === otherSlot).map((s) => (
                <option key={s} value={s}>{t(s)}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="label">{t("Superficie")}</label>
          <select className="input" value={draft.surface} onChange={(e) => set({ surface: e.target.value })}>
            {preferableSurfaces(offered, draft.surface).map((s) => (
              <option key={s} value={s}>{surfaceName(surfaces, s, t)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t("Esigenze di orario")}</label>
          <select
            className="input"
            value={draft.time_pref}
            onChange={(e) => set({ time_pref: e.target.value as TimePref })}
          >
            {(Object.keys(TIME_PREF_LABEL) as TimePref[]).map((p) => (
              <option key={p} value={p}>{t(TIME_PREF_LABEL[p])}</option>
            ))}
          </select>
        </div>
        {(draft.time_pref === "dopo" || draft.time_pref === "tra") && (
          <div>
            <label className="label">{t(draft.time_pref === "dopo" ? "Dopo le" : "Dalle")}</label>
            <input type="time" className="input" value={draft.time_from ?? ""} onChange={(e) => set({ time_from: e.target.value })} />
          </div>
        )}
        {(draft.time_pref === "prima" || draft.time_pref === "tra") && (
          <div>
            <label className="label">{t(draft.time_pref === "prima" ? "Prima delle" : "Alle")}</label>
            <input type="time" className="input" value={draft.time_to ?? ""} onChange={(e) => set({ time_to: e.target.value })} />
          </div>
        )}
      </div>
      <div>
        <label className="label">{t("Note (facoltative)")}</label>
        <input
          className="input"
          maxLength={300}
          placeholder={t("es. esco da scuola alle 13:30")}
          value={draft.note ?? ""}
          onChange={(e) => set({ note: e.target.value })}
        />
      </div>
      {closed && (
        <div>
          <label className="label" htmlFor={`change-reason-${day}-${slot}`}>{t("Motivo del cambio")}</label>
          <input
            id={`change-reason-${day}-${slot}`}
            className="input"
            required
            maxLength={REASON_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      )}
      {error && <p className="text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          className="btn"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              if (closed) {
                const res = await requestChange(day, slot, newSlot, draft, reason);
                if ("error" in res) setError(res.error);
                else setEditing(false);
                return;
              }
              const res = await savePreferences(day, slot, draft);
              if ("error" in res) return setError(res.error);
              onSaved({
                ...draft,
                time_from: draft.time_pref === "dopo" || draft.time_pref === "tra" ? draft.time_from : null,
                time_to: draft.time_pref === "prima" || draft.time_pref === "tra" ? draft.time_to : null,
                note: draft.note?.trim() || null,
              });
              setEditing(false);
            })
          }
        >
          {closed ? t(pending ? "Invio…" : "Invia richiesta") : t(pending ? "Salvataggio…" : "Salva")}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
          {t("Annulla")}
        </button>
      </div>
      <p className="text-xs text-stone-500">
        {t("Le preferenze aiutano lo staff a comporre l'orario, ma potrebbero non essere sempre rispettate.")}
        {closed && ` ${t("Il cambio vale solo se lo staff lo accetta: riceverai la risposta con una notifica.")}`}
      </p>
    </div>
  );
}
