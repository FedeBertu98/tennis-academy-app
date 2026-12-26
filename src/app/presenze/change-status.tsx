"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { useSurfaces } from "@/components/surfaces";
import { changeText, type ChangeRequest } from "@/lib/late-changes";
import { withdrawChange } from "./change-actions";

/** Stato dell'ultima richiesta di cambio per una fascia. */
export function ChangeStatus({ request }: { request: ChangeRequest }) {
  const t = useT();
  const { surfaces } = useSurfaces();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const slot = <span className="capitalize">{t(request.slot)}</span>;

  if (request.status === "accepted")
    return (
      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        ✓ {slot}: {t("cambio accettato.")} <span className="text-xs">{changeText(request, surfaces, t)}</span>
      </p>
    );
  if (request.status === "rejected")
    return (
      <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-700">
        {slot}: {t("cambio non accettato, la tua presenza resta com'era.")}
      </p>
    );
  return (
    <div className="space-y-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          🕐 {slot}: {t("cambio richiesto, in attesa di risposta.")}
        </span>
        <button
          type="button"
          className="text-xs underline"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await withdrawChange(request.id);
              setError("error" in res ? res.error : null);
            })
          }
        >
          {t("Ritira")}
        </button>
      </div>
      <p className="text-xs">{changeText(request, surfaces, t)}</p>
      {request.reason && <p className="text-xs">{t("Motivo")}: “{request.reason}”</p>}
      {error && <p className="text-red-700">{error}</p>}
    </div>
  );
}
