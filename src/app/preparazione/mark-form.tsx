"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import type { Slot } from "@/lib/types";
import { markPresent } from "./actions";
import { NegativeCheckbox } from "./negative";
import { TypeChips } from "./type-chips";

type Athlete = { id: string; name: string; available: boolean };

export function MarkForm({ day, slot, athletes, types }: { day: string; slot: Slot; athletes: Athlete[]; types: string[] }) {
  const t = useT();
  const [picked, setPicked] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [negative, setNegative] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  // un tipo o un atleta tolto nel frattempo non resta scelto di nascosto
  const selected = picked.filter((id) => athletes.some((a) => a.id === id));
  const selectedTypes = chosen.filter((x) => types.includes(x));

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = athletes.filter((a) => words.every((w) => a.name.toLowerCase().includes(w)));
  const available = shown.filter((a) => a.available);
  const others = shown.filter((a) => !a.available);

  const list = (items: Athlete[]) => (
    <ul className="grid sm:grid-cols-2">
      {items.map((a) => (
        <li key={a.id}>
          <label className="flex items-center gap-2 rounded px-1 py-2 text-sm hover:bg-stone-50">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0"
              checked={selected.includes(a.id)}
              onChange={(e) => {
                setSaved(null);
                setPicked(e.target.checked ? [...selected, a.id] : selected.filter((x) => x !== a.id));
              }}
            />
            {a.name}
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(null);
        setError(null);
        startTransition(async () => {
          const res = await markPresent({ day, slot, athletes: selected, types: selectedTypes, note, negative });
          if ("error" in res) return setError(res.error);
          setSaved(res.added);
          setPicked([]);
          setChosen([]);
          setNote("");
          setNegative(false);
          setQuery("");
        });
      }}
    >
      <h2 className="font-semibold">{t("Segna i presenti")}</h2>
      <fieldset>
        <legend className="label">{t("Che allenamento hanno svolto?")}</legend>
        <TypeChips types={types} selected={selectedTypes} onChange={setChosen} />
        <p className="mt-1 text-xs text-stone-600">{t("Puoi sceglierne più di uno.")}</p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="label">{t("Chi si è presentato?")}</legend>
        <input
          type="search"
          className="input"
          placeholder={t("Cerca per nome")}
          aria-label={t("Cerca per nome")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
        {words.length > 0 ? (
          shown.length ? list(shown) : <p className="text-sm text-stone-600">{t("Nessun atleta trovato.")}</p>
        ) : (
          <>
            <h3 className="text-sm font-medium text-stone-700">{t("Disponibili in questa fascia")} ({available.length})</h3>
            {available.length ? list(available) : (
              <p className="text-sm text-stone-600">{t("Nessun altro atleta si è dato disponibile in questa fascia.")}</p>
            )}
            {others.length > 0 && (
              <details>
                <summary className="cursor-pointer py-1 text-sm font-medium text-stone-700">{t("Altri atleti")} ({others.length})</summary>
                {list(others)}
              </details>
            )}
          </>
        )}
      </fieldset>
      <div>
        <label className="label" htmlFor="note">{t("Nota (facoltativa)")}</label>
        <input id="note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <NegativeCheckbox checked={negative} onChange={setNegative} />
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {saved !== null && <p className="text-sm text-emerald-700" role="status">✓ {t("Atleti segnati: {n}.", { n: saved })}</p>}
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? t("Salvo…") : t("Segna presenti ({n})", { n: selected.length })}
      </button>
    </form>
  );
}
