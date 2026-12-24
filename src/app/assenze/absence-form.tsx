"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import { REASON_MAX } from "@/lib/late-changes";
import { SLOTS, type Slot } from "@/lib/types";
import { addCoachAbsence, type ToReplace } from "./actions";

export function CoachAbsenceForm({
  coaches,
  today,
  initialDay,
}: {
  /** solo per l'admin: di chi è l'assenza. Senza, è quella di chi compila. */
  coaches?: { id: string; name: string }[];
  today: string;
  initialDay: string;
}) {
  const t = useT();
  const lang = useLang();
  const [coachId, setCoachId] = useState("");
  const [from, setFrom] = useState(initialDay);
  const [to, setTo] = useState("");
  const [slots, setSlots] = useState<Slot[]>(SLOTS);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<ToReplace[] | null>(null);
  const [pending, startTransition] = useTransition();

  const options: { label: string; value: Slot[] }[] = [
    { label: t("Tutto il giorno"), value: SLOTS },
    { label: t("Mattina"), value: ["mattina"] },
    { label: t("Pomeriggio"), value: ["pomeriggio"] },
  ];

  return (
    <form
      className="card space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          setError(null);
          setSaved(null);
          const res = await addCoachAbsence({ coachId, from, to, slots, reason });
          if ("error" in res) return setError(res.error);
          setSaved(res.toReplace);
          setTo("");
          setReason("");
        });
      }}
    >
      <h2 className="font-semibold">{t(coaches ? "Segna l'assenza di un allenatore" : "Segna un'assenza")}</h2>
      {coaches && (
        <div>
          <label className="label" htmlFor="coach">{t("Allenatore")}</label>
          <select id="coach" className="input" required value={coachId} onChange={(e) => setCoachId(e.target.value)}>
            <option value="" disabled>{t("Scegli l'allenatore")}</option>
            {coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="from">{t("Giorno")}</label>
          <input id="from" type="date" className="input" required min={today} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="to">{t("Fino al (solo se più giorni)")}</label>
          <input id="to" type="date" className="input" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} />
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
              onClick={() => setSlots(o.value)}
              className={`rounded-md py-2 ${active ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div>
        <label className="label" htmlFor="reason">{t("Motivo")}</label>
        <input
          id="reason"
          className="input"
          required
          maxLength={REASON_MAX}
          placeholder={t("es. ferie, torneo, visita medica")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <p className="mt-1 text-xs text-stone-600">
          {t(coaches ? "Lo vedono solo gli amministratori e l'allenatore." : "Lo vedono solo gli amministratori.")}
        </p>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {saved && (
        <div className="rounded-lg bg-brand-50 p-3 text-sm">
          <p>{t(coaches ? "Assenza segnata." : "Assenza segnata: gli amministratori la vedono preparando l'orario.")}</p>
          {saved.length > 0 && (
            <>
              <p className="mt-1 font-medium">{t(coaches ? "È in allenamenti già pubblicati, da sostituire:" : "Eri in allenamenti già pubblicati, da sostituire:")}</p>
              <ul className="ml-4 list-disc">
                {saved.map((s) => {
                  const text = `${formatDay(s.day, lang)}, ${s.court} ${s.start}`;
                  return (
                    <li key={`${s.day}${s.court}${s.start}`}>
                      {coaches ? <Link className="underline" href={`/admin/orario?giorno=${s.day}`}>{text}</Link> : text}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
      <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Segna assenza")}</button>
    </form>
  );
}
