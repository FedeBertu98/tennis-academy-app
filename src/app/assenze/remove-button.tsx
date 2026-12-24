"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import type { AbsencePeriod } from "@/lib/coach-absences";
import { removeCoachAbsence } from "./actions";

export function RemoveAbsence({ period, label }: { period: AbsencePeriod; label: string }) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <span className="shrink-0 text-right">
      <button
        type="button"
        className="text-xs text-stone-600 underline"
        disabled={pending}
        onClick={() => {
          if (!confirm(t("Togliere questa assenza? {period}", { period: label }))) return;
          startTransition(async () => {
            const res = await removeCoachAbsence(period);
            setError("error" in res ? res.error : null);
          });
        }}
      >
        {t(pending ? "Attendi…" : "Togli")}
      </button>
      {error && <span className="block text-xs text-red-700">{error}</span>}
    </span>
  );
}
