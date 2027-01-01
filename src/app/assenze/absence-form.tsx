"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import type { Key } from "@/lib/i18n";
import { SLOTS, type Role } from "@/lib/types";
import { AbsenceFields, type AbsenceValues } from "./absence-fields";
import { addCoachAbsence, type ToReplace } from "./actions";

const GROUPS: { role: Role; label: Key }[] = [
  { role: "coach", label: "Allenatori" },
  { role: "trainer", label: "Preparatori fisici" },
  { role: "admin", label: "Amministratori" },
];

export function CoachAbsenceForm({
  people,
  min,
  initialDay,
  scheduleLinks,
}: {
  /** solo per chi gestisce le assenze: di chi è l'assenza. Senza, è quella di chi compila. */
  people?: { id: string; name: string; role: Role }[];
  /** primo giorno che si può segnare; senza, anche giorni passati (solo admin) */
  min?: string;
  initialDay: string;
  /** se può aprire l'orario da comporre */
  scheduleLinks: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const [coachId, setCoachId] = useState("");
  const [values, setValues] = useState<AbsenceValues>({ from: initialDay, to: "", slots: SLOTS, reason: "", tournament: false });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<ToReplace[] | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="card space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          setError(null);
          setSaved(null);
          const res = await addCoachAbsence({ coachId, ...values });
          if ("error" in res) return setError(res.error);
          setSaved(res.toReplace);
          setValues((v) => ({ ...v, to: "", reason: "", tournament: false }));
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
      {people && !min && <p className="text-xs text-stone-600">{t("Puoi scegliere anche giorni passati, se un'assenza non era stata segnata.")}</p>}
      <AbsenceFields
        values={values}
        onChange={(change) => setValues((v) => ({ ...v, ...change }))}
        min={min}
        reasonHelp={t(people ? "Lo vedono solo la persona assente e chi gestisce le assenze." : "Lo vedono solo gli amministratori e chi gestisce le assenze dello staff.")}
      />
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
