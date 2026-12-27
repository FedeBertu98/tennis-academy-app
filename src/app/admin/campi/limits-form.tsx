"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { ATHLETES_LIMIT_MAX, type CourtLimits } from "@/lib/court-limits";
import type { Court } from "@/lib/types";
import { saveLimits } from "./actions";

const EMPTY: CourtLimits = { min_athletes: null, max_athletes: null };

/** Minimo e massimo di atleti: campo per campo, o gli stessi valori copiati su tutti. */
export function LimitsForm({ courts }: { courts: Court[] }) {
  const t = useT();
  const [all, setAll] = useState(EMPTY);
  /** solo i campi toccati e non ancora salvati */
  const [edits, setEdits] = useState<Record<number, CourtLimits>>({});
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (next: Record<number, CourtLimits>) => {
    setEdits(next);
    setMessage(null);
  };

  return (
    <form
      className="card space-y-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await saveLimits(courts.map((c) => ({ id: c.id, ...(edits[c.id] ?? pick(c)) })));
          if ("error" in res) return setMessage({ error: true, text: res.error });
          setEdits({});
          setMessage({ error: false, text: t("Limiti salvati ✓") });
        });
      }}
    >
      <div>
        <h2 className="font-semibold">{t("Atleti per campo")}</h2>
        <p className="text-xs text-stone-600">
          {t("Quanti atleti vuoi, al minimo e al massimo, in ogni sessione. Sotto il minimo l'orario ti avvisa; sopra il massimo non si può pubblicare. Vuoto = nessun limite.")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-50 p-2">
        <span className="w-full font-medium sm:w-32">{t("Tutti i campi")}</span>
        <Fields label={t("Tutti i campi")} value={all} onChange={setAll} />
        <button
          type="button"
          className="btn-secondary py-1"
          onClick={() => change(Object.fromEntries(courts.map((c) => [c.id, all])))}
        >
          {t("Copia su tutti")}
        </button>
      </div>
      <ul className="space-y-2 px-2">
        {courts.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2">
            <span className="w-full truncate sm:w-32">{c.name}</span>
            <Fields label={c.name} value={edits[c.id] ?? pick(c)} onChange={(v) => change({ ...edits, [c.id]: v })} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn py-1.5" disabled={pending || Object.keys(edits).length === 0}>{t("Salva limiti")}</button>
        {message && (
          <p role={message.error ? "alert" : "status"} className={message.error ? "text-red-700" : "text-brand-800"}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}

const pick = (c: Court): CourtLimits => ({ min_athletes: c.min_athletes, max_athletes: c.max_athletes });

function Fields({ label, value, onChange }: { label: string; value: CourtLimits; onChange: (v: CourtLimits) => void }) {
  const t = useT();
  const field = (key: keyof CourtLimits, text: string) => (
    <label className="flex items-center gap-1 text-xs text-stone-600">
      {text}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={ATHLETES_LIMIT_MAX}
        className="input w-16 py-1"
        aria-label={`${label}: ${text}`}
        placeholder="–"
        value={value[key] ?? ""}
        onChange={(e) => onChange({ ...value, [key]: e.target.value === "" ? null : Number(e.target.value) })}
      />
    </label>
  );
  return (
    <>
      {field("min_athletes", t("minimo"))}
      {field("max_athletes", t("massimo"))}
    </>
  );
}
