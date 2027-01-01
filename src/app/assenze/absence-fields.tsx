"use client";

import { useId } from "react";
import { useT } from "@/components/lang";
import { REASON_MAX } from "@/lib/late-changes";
import { SLOTS, type Slot } from "@/lib/types";

export type AbsenceValues = { from: string; to: string; slots: Slot[]; reason: string; tournament: boolean };

/** I campi di un'assenza, uguali per segnarla e per correggerla. */
export function AbsenceFields({
  values,
  onChange,
  min,
  max,
  reasonHelp,
}: {
  values: AbsenceValues;
  onChange: (change: Partial<AbsenceValues>) => void;
  min?: string;
  max?: string;
  reasonHelp: string;
}) {
  const t = useT();
  const id = useId();
  const { from, to, slots, reason, tournament } = values;
  const options: { label: string; value: Slot[] }[] = [
    { label: t("Tutto il giorno"), value: SLOTS },
    { label: t("Mattina"), value: ["mattina"] },
    { label: t("Pomeriggio"), value: ["pomeriggio"] },
  ];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`${id}from`}>{t("Giorno")}</label>
          <input id={`${id}from`} type="date" className="input" required min={min} max={max} value={from} onChange={(e) => onChange({ from: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor={`${id}to`}>{t("Fino al (solo se più giorni)")}</label>
          <input id={`${id}to`} type="date" className="input" min={from || min} max={max} value={to} onChange={(e) => onChange({ to: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-3 rounded-lg bg-stone-100 p-0.5 text-sm" role="group" aria-label={t("Quando")}>
        {options.map((o) => {
          const active = o.value.join() === slots.join();
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ slots: o.value })}
              className={`rounded-md py-2 ${active ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" checked={tournament} onChange={(e) => onChange({ tournament: e.target.checked })} />
        {t("È per un torneo (contata a parte)")}
      </label>
      <div>
        <label className="label" htmlFor={`${id}reason`}>{t(tournament ? "Quale torneo (facoltativo)" : "Motivo")}</label>
        <input
          id={`${id}reason`}
          className="input"
          required={!tournament}
          maxLength={REASON_MAX}
          placeholder={tournament ? undefined : t("es. ferie, visita medica")}
          value={reason}
          onChange={(e) => onChange({ reason: e.target.value })}
        />
        <p className="mt-1 text-xs text-stone-600">{reasonHelp}</p>
      </div>
    </>
  );
}
