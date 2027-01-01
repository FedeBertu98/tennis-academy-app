"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useT } from "@/components/lang";
import type { AbsencePeriod } from "@/lib/coach-absences";
import { AbsenceFields, type AbsenceValues } from "./absence-fields";
import { editPastAbsence } from "./actions";

/** Solo per gli admin: un'assenza passata (`children`) con i comandi per correggerla o toglierla. */
export function EditPastAbsence({ period, label, max, children }: { period: AbsencePeriod; label: string; max: string; children: ReactNode }) {
  const t = useT();
  const [values, setValues] = useState<AbsenceValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const send = (change: AbsenceValues | null) =>
    startTransition(async () => {
      setError(null);
      const res = await editPastAbsence(period, change);
      if ("error" in res) setError(res.error);
      else setValues(null);
    });
  const errorText = error && <p className="text-sm text-red-700">{error}</p>;

  if (values)
    return (
      <form
        className="space-y-3 py-1"
        onSubmit={(e) => {
          e.preventDefault();
          send(values);
        }}
      >
        <p className="font-medium">{label}</p>
        <AbsenceFields
          values={values}
          onChange={(change) => setValues({ ...values, ...change })}
          max={max}
          reasonHelp={t("Lo vedono solo la persona assente e chi gestisce le assenze.")}
        />
        {errorText}
        <div className="flex gap-2">
          <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva")}</button>
          <button
            type="button"
            className="btn-secondary"
            disabled={pending}
            onClick={() => {
              setError(null);
              setValues(null);
            }}
          >
            {t("Annulla")}
          </button>
        </div>
      </form>
    );

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 break-words">{children}</div>
        <span className="flex shrink-0 gap-3 text-xs text-stone-600">
          <button
            type="button"
            className="underline"
            disabled={pending}
            onClick={() => {
              setError(null);
              setValues({
                from: period.from,
                to: period.to === period.from ? "" : period.to,
                slots: period.slots,
                reason: period.reason,
                tournament: period.tournament,
              });
            }}
          >
            {t("Modifica")}
          </button>
          <button
            type="button"
            className="underline"
            disabled={pending}
            onClick={() => {
              if (confirm(t("Togliere questa assenza? {period}", { period: label }))) send(null);
            }}
          >
            {t(pending ? "Attendi…" : "Togli")}
          </button>
        </span>
      </div>
      {errorText}
    </>
  );
}
