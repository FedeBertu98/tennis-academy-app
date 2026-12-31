"use client";

import { useState } from "react";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import { counted, countTypes, type FitnessAthlete } from "@/lib/fitness";
import { NegativeBadge } from "../negative";

const fullName = (a: FitnessAthlete) => `${a.last_name} ${a.first_name}`.trim();

const negatives = (a: FitnessAthlete) => a.sessions.length - counted(a.sessions).length;

/** Atleti dal più presente; aprendo un nome si vedono i suoi allenamenti del mese. */
export function AthletesMonth({ athletes }: { athletes: FitnessAthlete[] }) {
  const t = useT();
  const lang = useLang();
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = athletes.filter((a) => words.every((w) => fullName(a).toLowerCase().includes(w)));
  // l'ordine per nome arriva già dal database
  const came = shown.filter((a) => a.sessions.length > 0).sort((a, b) => counted(b.sessions).length - counted(a.sessions).length);
  const never = shown.filter((a) => a.sessions.length === 0);

  return (
    <section className="card space-y-2 text-sm">
      <h2 className="font-semibold">{t("Atleti")}</h2>
      <input
        type="search"
        className="input"
        placeholder={t("Cerca per nome")}
        aria-label={t("Cerca per nome")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {shown.length === 0 && <p className="text-stone-600">{t("Nessun atleta trovato.")}</p>}
      <ul className="divide-y divide-stone-100">
        {came.map((a) => (
          <li key={a.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-start gap-3 py-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <strong className="block break-words">{fullName(a)}</strong>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {countTypes(a.sessions).map(({ name, count }) => (
                      <span key={name} className="rounded bg-gold-100 px-1.5 py-0.5 text-xs">{name} {count}</span>
                    ))}
                    {negatives(a) > 0 && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-800">{t("sessioni negative: {n}", { n: negatives(a) })}</span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {t("presenze:")} <strong>{counted(a.sessions).length}</strong>
                </span>
                <span className="text-stone-400 transition-transform group-open:rotate-90" aria-hidden>›</span>
              </summary>
              <ul className="mb-3 space-y-2 border-l-2 border-gold-500 pl-3">
                {a.sessions.map((s) => (
                  <li key={`${s.day}${s.slot}`}>
                    <span className="font-medium">{formatDay(s.day, lang, { weekday: "short", month: "short" })}, {t(s.slot)}</span>{" "}
                    {s.negative && <NegativeBadge />}
                    <span className="block">{s.types.join(", ")}</span>
                    {s.note && <span className="block break-words text-stone-600">{s.note}</span>}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      {never.length > 0 && (
        <details open={words.length > 0 || undefined}>
          <summary className="cursor-pointer py-1 font-medium text-stone-700">{t("Mai presenti in questo mese")} ({never.length})</summary>
          <ul className="grid sm:grid-cols-2">
            {never.map((a) => <li key={a.id} className="py-1">{fullName(a)}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
