"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import { REASON_MAX } from "@/lib/late-changes";
import type { Key } from "@/lib/i18n";
import { SLOTS, type Role, type Slot } from "@/lib/types";
import { addCoachAbsence, type ToReplace } from "./actions";

const GROUPS: { role: Role; label: Key }[] = [
  { role: "coach", label: "Allenatori" },
  { role: "trainer", label: "Preparatori fisici" },
  { role: "admin", label: "Amministratori" },
];

export function CoachAbsenceForm({
  people,
  today,
  initialDay,
  scheduleLinks,
}: {
  /** solo per chi gestisce le assenze: di chi è l'assenza. Senza, è quella di chi compila. */
  people?: { id: string; name: string; role: Role }[];
  today: string;
  initialDay: string;
  /** se può aprire l'orario da comporre */
  scheduleLinks: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const [coachId, setCoachId] = useState("");
  const [from, setFrom] = useState(initialDay);
  const [to, setTo] = useState("");
  const [slots, setSlots] = useState<Slot[]>(SLOTS);
  const [reason, setReason] = useState("");
  const [tournament, setTournament] = useState(false);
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
          const res = await addCoachAbsence({ coachId, from, to, slots, reason, tournament });
          if ("error" in res) return setError(res.error);
          setSaved(res.toReplace);
          setTo("");
          setReason("");
          setTournament(false);
        });
      }}
    >
      <h2 className="font-semibold">{t(people ? "Segna l'assenza di una persona dello staff" : "Segna un'assenza")}</h2>
      {people && (
        <div>
          <label className="label" htmlFor="coach">{t("Chi è assente")}</label>
          <select id="coach" className="input" required value={coachId} onChange={(e) => setCoachId(e.target.value)}>
            <option value="" disabled>{t("Scegli la persona")}</option>
            {GROUPS.map(({ role, label }) => {
              const list = people.filter((p) => p.role === role);
              return list.length > 0 && (
                <optgroup key={role} label={t(label)}>
                  {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </optgroup>
              );
            })}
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
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" checked={tournament} onChange={(e) => setTournament(e.target.checked)} />
        {t("È per un torneo (contata a parte)")}
      </label>
      <div>
        <label className="label" htmlFor="reason">{t(tournament ? "Quale torneo (facoltativo)" : "Motivo")}</label>
        <input
          id="reason"
          className="input"
          required={!tournament}
          maxLength={REASON_MAX}
          placeholder={tournament ? undefined : t("es. ferie, visita medica")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <p className="mt-1 text-xs text-stone-600">
          {t(people ? "Lo vedono solo la persona assente e chi gestisce le assenze." : "Lo vedono solo gli amministratori e chi gestisce le assenze dello staff.")}
        </p>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {saved && (
        <div className="rounded-lg bg-brand-50 p-3 text-sm">
          <p>{t(people ? "Assenza segnata." : "Assenza segnata: gli amministratori la vedono nell'app.")}</p>
          {saved.length > 0 && (
            <>
              <p className="mt-1 font-medium">{t(people ? "È in allenamenti già pubblicati, da sostituire:" : "Eri in allenamenti già pubblicati, da sostituire:")}</p>
              <ul className="ml-4 list-disc">
                {saved.map((s) => {
                  const text = `${formatDay(s.day, lang)}, ${s.court} ${s.start}`;
                  return (
                    <li key={`${s.day}${s.court}${s.start}`}>
                      {scheduleLinks ? <Link className="underline" href={`/admin/orario?giorno=${s.day}`}>{text}</Link> : text}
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
