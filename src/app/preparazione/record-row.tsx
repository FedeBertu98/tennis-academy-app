"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import type { FitnessRecord } from "@/lib/types";
import { removeRecord, updateRecord } from "./actions";
import { NegativeBadge, NegativeCheckbox } from "./negative";
import { TypeChips } from "./type-chips";

/** Un atleta presente: si possono correggere tipo e nota, o toglierlo. */
export function RecordRow({ record: r, types }: { record: FitnessRecord; types: string[] }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState(r.types);
  const [note, setNote] = useState(r.note ?? "");
  const [negative, setNegative] = useState(r.negative);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const name = `${r.last_name} ${r.first_name}`.trim();

  const run = (action: () => Promise<{ ok: true } | { error: string }>) =>
    startTransition(async () => {
      const res = await action();
      setError("error" in res ? res.error : null);
      if ("ok" in res) setEditing(false);
    });

  return (
    <li className="space-y-2 py-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 break-words">
          <strong>{name}</strong>
          {!editing && (
            <>
              <div className="mt-1 flex flex-wrap gap-1">
                {r.negative && <NegativeBadge />}
                {r.types.map((x) => <span key={x} className="rounded bg-gold-100 px-1.5 py-0.5 text-xs">{x}</span>)}
              </div>
              {r.note && <div className="mt-1 text-stone-700">{r.note}</div>}
            </>
          )}
          {r.recorded_by_name && <div className="mt-1 text-xs text-stone-500">{t("Segnato da {name}", { name: r.recorded_by_name })}</div>}
        </div>
        {!editing && (
          <div className="flex shrink-0 gap-3 text-xs text-stone-600">
            <button
              type="button"
              className="py-1 underline"
              onClick={() => {
                setChosen(r.types);
                setNote(r.note ?? "");
                setNegative(r.negative);
                setEditing(true);
              }}
            >
              {t("Modifica")}
            </button>
            <button
              type="button"
              className="py-1 underline"
              disabled={pending}
              onClick={() => confirm(t("Togliere {name} dai presenti?", { name })) && run(() => removeRecord(r.id))}
            >
              {t("Togli")}
            </button>
          </div>
        )}
      </div>
      {editing && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateRecord(r.id, { types: chosen, note, negative }));
          }}
        >
          {/* anche i tipi già registrati ma tolti dall'elenco */}
          <TypeChips types={[...new Set([...types, ...r.types])]} selected={chosen} onChange={setChosen} />
          <input
            className="input"
            maxLength={300}
            aria-label={t("Nota (facoltativa)")}
            placeholder={t("Nota (facoltativa)")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <NegativeCheckbox checked={negative} onChange={setNegative} />
          <div className="flex gap-2">
            <button className="btn py-1" disabled={pending}>{t(pending ? "Salvo…" : "Salva")}</button>
            <button type="button" className="btn-secondary py-1" onClick={() => setEditing(false)}>{t("Annulla")}</button>
          </div>
        </form>
      )}
      {error && <p className="text-red-700" role="alert">{error}</p>}
    </li>
  );
}
