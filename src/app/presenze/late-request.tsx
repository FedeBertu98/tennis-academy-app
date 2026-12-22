"use client";

import { useState, useTransition } from "react";
import { formatDeadline } from "@/lib/dates";
import { LATE_MESSAGE_MAX, type LateRequest } from "@/lib/late-requests";
import type { Slot } from "@/lib/types";
import { sendLateRequest, withdrawLateRequest } from "./late-actions";

/** Una fascia a scadenza passata: chiedere di essere inserito, oppure lo stato della richiesta. */
export function LateRequestBox({
  day,
  slot,
  closesAt,
  request,
  present,
}: {
  day: string;
  slot: Slot;
  /** termine per le richieste; null = disattivate */
  closesAt: string | null;
  request?: LateRequest;
  present: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [canAsk] = useState(() => closesAt !== null && Date.now() < new Date(closesAt).getTime());

  const run = (fn: () => Promise<{ ok: true } | { error: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if ("error" in res) setError(res.error);
      else setOpen(false);
    });

  if (present) {
    if (request?.status !== "accepted") return null;
    return (
      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        ✓ <span className="capitalize">{slot}</span>: richiesta accettata, sei tra i disponibili.
      </p>
    );
  }

  if (request?.status === "pending")
    return (
      <div className="space-y-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            🕐 <span className="capitalize">{slot}</span>: richiesta inviata, in attesa di risposta.
          </span>
          <button
            type="button"
            className="text-xs underline"
            disabled={pending}
            onClick={() => run(() => withdrawLateRequest(request.id))}
          >
            Ritira
          </button>
        </div>
        {request.message && <p className="text-xs">“{request.message}”</p>}
        {error && <p className="text-red-700">{error}</p>}
      </div>
    );

  if (request)
    return (
      <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-700">
        <span className="capitalize">{slot}</span>:{" "}
        {request.status === "rejected"
          ? "richiesta non accettata."
          : "non risulti più tra i disponibili, contatta lo staff."}
      </p>
    );

  if (!canAsk || !closesAt) return null;

  if (!open)
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
          Chiedi di essere inserito · {slot}
        </button>
        <span className="text-xs text-stone-500">entro {formatDeadline(closesAt)}</span>
      </div>
    );

  return (
    <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
      <label className="label" htmlFor={`late-${day}-${slot}`}>
        Richiesta per la {slot === "mattina" ? "mattina" : "sessione del pomeriggio"}: messaggio (facoltativo)
      </label>
      <input
        id={`late-${day}-${slot}`}
        className="input"
        maxLength={LATE_MESSAGE_MAX}
        placeholder="es. posso arrivare dalle 15:30"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      {error && <p className="text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn" disabled={pending} onClick={() => run(() => sendLateRequest(day, slot, message))}>
          {pending ? "Invio…" : "Invia richiesta"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Annulla
        </button>
      </div>
      <p className="text-xs text-stone-500">Lo staff decide se inserirti: riceverai la risposta con una notifica.</p>
    </div>
  );
}
