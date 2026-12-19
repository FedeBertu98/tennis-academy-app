"use client";

import { useCallback, useState, useTransition } from "react";
import { savePreferences, setAvailability } from "./actions";
import { formatDay, formatDeadline } from "@/lib/dates";
import { Countdown } from "@/components/countdown";
import {
  SLOTS,
  SURFACES,
  SURFACE_LABEL,
  TIME_PREF_LABEL,
  timePrefText,
  type Preferences,
  type Slot,
  type Surface,
  type TimePref,
} from "@/lib/types";

export type DayInfo = { day: string; deadline: string };

const SLOT_LABEL: Record<Slot, string> = { mattina: "☀️ Mattina", pomeriggio: "🌇 Pomeriggio" };

export function AvailabilityList({
  days,
  initial,
  defaultSurface,
}: {
  days: DayInfo[];
  initial: Record<string, Preferences>;
  defaultSurface: Surface;
}) {
  const [entries, setEntries] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {error && <p className="sticky top-2 z-10 rounded-lg bg-red-50 p-3 text-sm text-red-800 shadow">{error}</p>}
      {days.map((d, i) => (
        <DayCard
          key={d.day}
          info={d}
          index={i}
          entries={entries}
          setEntries={setEntries}
          setError={setError}
          defaultSurface={defaultSurface}
        />
      ))}
    </div>
  );
}

function DayCard({
  info,
  index,
  entries,
  setEntries,
  setError,
  defaultSurface,
}: {
  info: DayInfo;
  index: number;
  entries: Record<string, Preferences>;
  setEntries: React.Dispatch<React.SetStateAction<Record<string, Preferences>>>;
  setError: (e: string | null) => void;
  defaultSurface: Surface;
}) {
  const [closed, setClosed] = useState(() => new Date(info.deadline).getTime() <= Date.now());
  const onExpire = useCallback(() => setClosed(true), []);
  const [, startTransition] = useTransition();

  function toggle(slot: Slot) {
    const key = `${info.day}|${slot}`;
    const prev = entries[key];
    const on = !prev;
    const prefs: Preferences = { surface: defaultSurface, time_pref: "nessuna", time_from: null, time_to: null, note: null };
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
    <div className={`card space-y-3 ${closed ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-medium capitalize">
          {index === 0 ? "Oggi · " : index === 1 ? "Domani · " : ""}
          {formatDay(info.day)}
        </div>
        <div className="text-right text-xs">
          <Countdown deadline={info.deadline} onExpire={onExpire} />
          <div className="text-stone-500">entro {formatDeadline(info.deadline)}</div>
        </div>
      </div>

      <div className="flex gap-2">
        {SLOTS.map((slot) => {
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
                  ? "border-green-700 bg-green-700 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
              }`}
            >
              {SLOT_LABEL[slot]} {on ? "✓" : ""}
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
            onSaved={(p) => setEntries((cur) => ({ ...cur, [key]: p }))}
          />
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
  onSaved,
}: {
  day: string;
  slot: Slot;
  prefs: Preferences;
  closed: boolean;
  onSaved: (p: Preferences) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(prefs);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timeText = timePrefText(prefs);

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
        <span className="text-stone-700">
          <span className="font-medium capitalize">{slot}:</span> {SURFACE_LABEL[prefs.surface]}
          {timeText && <> · {timeText}</>}
          {prefs.note && <> · “{prefs.note}”</>}
        </span>
        {!closed && (
          <button
            type="button"
            className="text-xs font-medium text-green-800 underline"
            onClick={() => {
              setDraft(prefs);
              setEditing(true);
            }}
          >
            Preferenze
          </button>
        )}
      </div>
    );
  }

  const set = (patch: Partial<Preferences>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
      <div className="font-medium capitalize">Preferenze {slot}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Superficie</label>
          <select className="input" value={draft.surface} onChange={(e) => set({ surface: e.target.value as Surface })}>
            {SURFACES.map((s) => (
              <option key={s} value={s}>{SURFACE_LABEL[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Esigenze di orario</label>
          <select
            className="input"
            value={draft.time_pref}
            onChange={(e) => set({ time_pref: e.target.value as TimePref })}
          >
            {(Object.keys(TIME_PREF_LABEL) as TimePref[]).map((t) => (
              <option key={t} value={t}>{TIME_PREF_LABEL[t]}</option>
            ))}
          </select>
        </div>
        {(draft.time_pref === "dopo" || draft.time_pref === "tra") && (
          <div>
            <label className="label">{draft.time_pref === "dopo" ? "Dopo le" : "Dalle"}</label>
            <input type="time" className="input" value={draft.time_from ?? ""} onChange={(e) => set({ time_from: e.target.value })} />
          </div>
        )}
        {(draft.time_pref === "prima" || draft.time_pref === "tra") && (
          <div>
            <label className="label">{draft.time_pref === "prima" ? "Prima delle" : "Alle"}</label>
            <input type="time" className="input" value={draft.time_to ?? ""} onChange={(e) => set({ time_to: e.target.value })} />
          </div>
        )}
      </div>
      <div>
        <label className="label">Note (facoltative)</label>
        <input
          className="input"
          maxLength={300}
          placeholder="es. esco da scuola alle 13:30"
          value={draft.note ?? ""}
          onChange={(e) => set({ note: e.target.value })}
        />
      </div>
      {error && <p className="text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          className="btn"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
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
          {pending ? "Salvataggio…" : "Salva"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
          Annulla
        </button>
      </div>
      <p className="text-xs text-stone-500">
        Le preferenze aiutano lo staff a comporre l&apos;orario, ma potrebbero non essere sempre rispettate.
      </p>
    </div>
  );
}
