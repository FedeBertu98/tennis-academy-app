"use client";

import { useState, useSyncExternalStore } from "react";
import { useT } from "@/components/lang";
import type { StaffAbsence } from "@/lib/coach-absences";
import { askedStart } from "@/lib/propose";
import type { Draft } from "@/lib/propose-draft";
import type { PoolAthlete } from "@/lib/schedule";
import { slotsText, type SlotSet } from "@/lib/slot-sets";
import { SLOTS, type Slot } from "@/lib/types";

const KEY = "orario-proposta";
const listeners = new Set<() => void>();
/** undefined = non ancora letta dal dispositivo */
let current: Draft | null | undefined;

function read(): Draft | null {
  if (current === undefined) {
    try {
      current = JSON.parse(localStorage.getItem(KEY) ?? "null") as Draft | null;
    } catch {
      current = null;
    }
  }
  return current;
}

/** Ricorda su questo dispositivo l'ultima bozza proposta, così si può scartare anche dopo aver ricaricato la pagina. */
export function saveDraft(draft: Draft | null) {
  current = draft;
  try {
    if (draft) localStorage.setItem(KEY, JSON.stringify(draft));
    else localStorage.removeItem(KEY);
  } catch {
    // navigazione privata: resta valida finché la pagina è aperta
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** L'ultima bozza proposta, se è di questo giorno. */
export function useDraft(day: string) {
  const draft = useSyncExternalStore(subscribe, read, () => null);
  return draft?.day === day ? draft : null;
}

/** Scelte prima di preparare la bozza: fasce e allenatori che ci sono. */
export function ProposePanel({
  slotSets,
  coaches,
  usual,
  absences,
  pending,
  onPropose,
  onClose,
}: {
  slotSets: SlotSet[];
  coaches: { id: string; name: string }[];
  /** allenatori che hanno allenato di recente: partono già spuntati */
  usual: string[];
  absences: StaffAbsence[];
  pending: boolean;
  onPropose: (setId: string, coachIds: string[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const absentAt = (id: string) => SLOTS.filter((slot) => absences.some((a) => a.coach_id === id && a.slot === slot));
  const present = coaches.filter((c) => absentAt(c.id).length < SLOTS.length);
  const [chosen, setChosen] = useState(() => {
    const recent = present.filter((c) => usual.includes(c.id));
    return new Set((recent.length ? recent : present).map((c) => c.id));
  });
  const [setId, setSetId] = useState(slotSets[0]?.id ?? "");
  const away = coaches.filter((c) => !present.includes(c));
  return (
    <section className="card space-y-3 text-sm">
      <div>
        <h2 className="font-semibold">{t("Proponi orario")}</h2>
        <p className="mt-1 text-stone-600">
          {t("L'app inserisce chi è disponibile e non è ancora in orario. Quello che hai già inserito non cambia. È solo una bozza: la correggi o la scarti, e nessuno la vede finché non pubblichi.")}
        </p>
      </div>
      {slotSets.length > 1 && (
        <label className="block">
          <span className="font-medium">{t("Fasce da usare")}</span>
          <select className="input mt-1" value={setId} onChange={(e) => setSetId(e.target.value)}>
            {slotSets.map((s) => <option key={s.id} value={s.id}>{s.name} ({slotsText(s.slots)})</option>)}
          </select>
        </label>
      )}
      <fieldset>
        <legend className="font-medium">{t("Allenatori che ci sono")}</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
          {present.map((c) => {
            const [missing] = absentAt(c.id);
            return (
              <label key={c.id} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={chosen.has(c.id)}
                  onChange={(e) => {
                    const next = new Set(chosen);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    setChosen(next);
                  }}
                />
                {c.name}
                {missing && <span className="text-xs text-red-800">({t(missing === "mattina" ? "assente la mattina" : "assente il pomeriggio")})</span>}
              </label>
            );
          })}
        </div>
        {away.length > 0 && <p className="mt-2 text-xs text-stone-500">{t("Assenti tutto il giorno: {names}", { names: away.map((c) => c.name).join(", ") })}</p>}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={pending || chosen.size === 0} onClick={() => onPropose(setId, [...chosen])}>
          {t(pending ? "Preparo la bozza…" : "Prepara la bozza")}
        </button>
        <button className="btn-secondary" disabled={pending} onClick={onClose}>{t("Annulla")}</button>
      </div>
    </section>
  );
}

const REASON = {
  time: "nessuna sessione libera nei suoi orari",
  weekly: "ha raggiunto il massimo settimanale",
  room: "non c'era più posto",
} as const;

/** Dopo la proposta: chi è rimasto fuori, che cosa controllare e il pulsante per scartarla. */
export function DraftNotice({
  draft,
  athletes,
  assigned,
  pending,
  onDiscard,
  onKeep,
}: {
  draft: Draft;
  athletes: Map<string, PoolAthlete>;
  assigned: Map<string, Record<Slot, number>>;
  pending: boolean;
  onDiscard: () => void;
  onKeep: () => void;
}) {
  const t = useT();
  // chi nel frattempo è stato inserito a mano o non è più disponibile non va più segnalato
  const out = draft.leftOut.flatMap((l) => {
    const a = athletes.get(l.id);
    return a?.slots[l.slot] && !assigned.get(l.id)?.[l.slot] ? [{ ...l, name: a.name }] : [];
  });
  const placed = [...new Set(draft.people.map(([, id]) => id))].flatMap((id) => athletes.get(id) ?? []);
  const noLevel = placed.filter((a) => !a.ranking || a.ranking === "NC");
  const notes = placed.flatMap((a) =>
    SLOTS.flatMap((slot) => {
      const note = a.slots[slot]?.note;
      return note && !askedStart(note) ? [`${a.name}: “${note}”`] : [];
    }),
  );
  return (
    <section className="space-y-2 rounded-lg border border-gold-600 bg-gold-100 p-3 text-sm text-brand-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          <strong>{t("Bozza proposta dall'app.")}</strong> {t("Controllala e correggila: nessuno la vede finché non pubblichi.")}
        </p>
        <span className="flex gap-2">
          <button className="btn-secondary py-1" disabled={pending} onClick={onKeep}>{t("Va bene, tienila")}</button>
          <button className="btn-secondary py-1 text-red-700" disabled={pending} onClick={onDiscard}>{t("Scarta la bozza")}</button>
        </span>
      </div>
      {out.length > 0 && (
        <div>
          <div className="font-medium">{t("Rimasti fuori")}</div>
          <ul className="ml-4 list-disc text-xs">
            {out.map((l) => <li key={`${l.id}|${l.slot}`}>{l.name}, {t(l.slot)}: {t(REASON[l.reason])}</li>)}
          </ul>
        </div>
      )}
      {noLevel.length > 0 && (
        <p className="text-xs">
          {t("Senza classifica, controlla con chi sono (gli atleti contano come NC): {names}", { names: noLevel.map((a) => a.name).join(", ") })}
        </p>
      )}
      {notes.length > 0 && (
        <div>
          <div className="text-xs font-medium">{t("Note che l'app non ha saputo interpretare")}</div>
          <ul className="ml-4 list-disc text-xs">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
