"use client";

import { useRef, useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { SLOT_SET_NAME_MAX, SLOT_SETS_MAX, slotsText, type SlotSet } from "@/lib/slot-sets";
import { saveSlotSets, type SlotSetsState } from "../actions";

type Row = { id: string; name: string; text: string };

/** Gruppi di fasce standard: si aggiungono, si rinominano, si eliminano e si sceglie il principale. */
export function SlotSetsForm({ sets }: { sets: SlotSet[] }) {
  const t = useT();
  const [rows, setRows] = useState<Row[]>(() => sets.map((s) => ({ id: s.id, name: s.name, text: slotsText(s.slots) })));
  const [main, setMain] = useState(sets[0]?.id ?? "");
  const [state, setState] = useState<SlotSetsState>(null);
  const [pending, startTransition] = useTransition();
  const added = useRef(0);

  const edit = (id: string, patch: Partial<Row>) => {
    setState(null);
    setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const add = () => {
    const id = `${Date.now().toString(36)}${added.current++}`;
    setState(null);
    setRows((cur) => [...cur, { id, name: "", text: "" }]);
    if (!rows.length) setMain(id);
  };
  const remove = (row: Row) => {
    if ((row.name || row.text) && !confirm(t("Eliminare il gruppo {name}? Gli orari già creati non cambiano.", { name: row.name }))) return;
    const rest = rows.filter((r) => r.id !== row.id);
    setState(null);
    setRows(rest);
    if (main === row.id) setMain(rest[0]?.id ?? "");
  };

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await saveSlotSets(rows, main);
          setState(res);
          if (res && "sets" in res) setRows(res.sets.map((s) => ({ id: s.id, name: s.name, text: slotsText(s.slots) })));
        });
      }}
    >
      <div>
        <h2 className="font-semibold">{t("Fasce standard dell'orario")}</h2>
        <p className="text-sm text-stone-600">
          {t("Puoi salvare più gruppi di fasce, per esempio uno per l'inverno e uno per l'estate, e chiamarli come vuoi. Nella pagina Orario ogni gruppo ha il suo pulsante, che crea le sue fasce su tutti i campi attivi.")}
        </p>
        <p className="mt-1 text-sm text-stone-600">
          {t("Il gruppo principale serve anche a calcolare fino a quando gli atleti possono mandare richieste in ritardo e comunicare assenze.")}
        </p>
      </div>
      {rows.map((r, i) => (
        <fieldset key={r.id} disabled={pending} className="space-y-3 rounded-lg border border-stone-200 p-3 text-sm">
          <div>
            <label className="label" htmlFor={`set-name-${r.id}`}>{t("Nome del gruppo")}</label>
            <input
              id={`set-name-${r.id}`}
              className="input"
              value={r.name}
              maxLength={SLOT_SET_NAME_MAX}
              placeholder={t(i ? "es. Estate" : "es. Inverno")}
              onChange={(e) => edit(r.id, { name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor={`set-slots-${r.id}`}>{t("Fasce (inizio-fine, separate da virgola)")}</label>
            <textarea
              id={`set-slots-${r.id}`}
              className="input font-mono"
              rows={3}
              value={r.text}
              placeholder="09:00-11:00, 11:00-13:00, 14:00-15:30"
              onChange={(e) => edit(r.id, { text: e.target.value })}
              required
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="main"
                className="h-4 w-4"
                checked={main === r.id}
                onChange={() => {
                  setState(null);
                  setMain(r.id);
                }}
              />
              {t("Gruppo principale")}
            </label>
            {rows.length > 1 && (
              <button type="button" className="text-red-700 underline" onClick={() => remove(r)}>{t("Elimina gruppo")}</button>
            )}
          </div>
        </fieldset>
      ))}
      <p className="text-xs text-stone-500">{t("Esempio:")} 09:00-11:00, 11:00-13:00, 14:00-15:30, 15:30-17:00</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending || !rows.length}>{t(pending ? "Salvo…" : "Salva fasce")}</button>
        {rows.length < SLOT_SETS_MAX && (
          <button type="button" className="btn-secondary" disabled={pending} onClick={add}>＋ {t("Aggiungi gruppo")}</button>
        )}
        {state && "sets" in state && <span className="text-sm text-emerald-700">✓ {t("Fasce salvate")}</span>}
        {state && "error" in state && <span className="text-sm text-red-700">{state.error}</span>}
      </div>
    </form>
  );
}
