"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { ABSENCE_REASON_MAX, type Absence } from "@/lib/late-changes";
import type { Slot } from "@/lib/types";
import { declareAbsence } from "./change-actions";

/** Una fascia a scadenza passata: comunicare l'assenza, oppure l'assenza già comunicata. */
export function AbsenceBox({
  day,
  slot,
  until,
  absence,
  expected,
  onDeclared,
}: {
  day: string;
  slot: Slot;
  /** fino a quando si può comunicare; null = funzione non disponibile */
  until: string | null;
  absence?: Absence;
  /** l'atleta è tra i disponibili o nell'orario pubblicato */
  expected: boolean;
  onDeclared: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [inTime] = useState(() => until !== null && Date.now() < new Date(until).getTime());

  if (absence)
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">
        🚫 <span className="capitalize">{t(slot)}</span>: {t("hai comunicato la tua assenza.")}
        {absence.reason && <span className="text-xs"> “{absence.reason}”</span>}
      </p>
    );
  if (!expected || !inTime) return null;

  if (!open)
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        {t("Comunica assenza")} · {t(slot)}
      </button>
    );

  return (
    <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
      <label className="label" htmlFor={`absence-${day}-${slot}`}>
        {t(slot === "mattina" ? "Assenza della mattina: motivo (facoltativo)" : "Assenza del pomeriggio: motivo (facoltativo)")}
      </label>
      <input
        id={`absence-${day}-${slot}`}
        className="input"
        maxLength={ABSENCE_REASON_MAX}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      {error && <p className="text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          className="btn"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const res = await declareAbsence(day, slot, reason);
              if ("error" in res) return setError(res.error);
              setOpen(false);
              onDeclared();
            })
          }
        >
          {t(pending ? "Invio…" : "Conferma assenza")}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          {t("Annulla")}
        </button>
      </div>
      <p className="text-xs text-stone-600">
        {t("Lo staff viene avvisato subito. Per tornare in lista dovrai chiedere di essere inserito.")}
      </p>
    </div>
  );
}
