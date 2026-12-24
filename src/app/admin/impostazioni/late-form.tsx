"use client";

import { useActionState, useState } from "react";
import { SLOTS, type Slot } from "@/lib/types";
import { useT } from "@/components/lang";
import type { Translate } from "@/lib/i18n";
import { saveLateSettings, type LateSettingsState } from "../late-actions";

const DAY = 24 * 60;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Minuti rispetto alla mezzanotte del giorno di allenamento -> "08:00 del giorno stesso" */
function describe(min: number, t: Translate) {
  const back = Math.max(0, Math.ceil(-min / DAY));
  const m = min + back * DAY;
  const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  if (back === 0) return t("{time} del giorno stesso", { time });
  if (back === 1) return t("{time} del giorno prima", { time });
  return t("{time} di {n} giorni prima", { time, n: back });
}

export function LateForm({
  minutes,
  starts,
  deadlineTime,
  daysBefore,
}: {
  minutes: number | null;
  /** inizio degli allenamenti di mattina e pomeriggio */
  starts: Record<Slot, string>;
  deadlineTime: string;
  daysBefore: number;
}) {
  const t = useT();
  const start = minutes ?? 0;
  const [enabled, setEnabled] = useState(minutes != null);
  const [hours, setHours] = useState(String(Math.floor(start / 60)));
  const [mins, setMins] = useState(String(start % 60));
  const [state, action, pending] = useActionState<LateSettingsState, FormData>(saveLateSettings, null);

  const before = Number(hours || 0) * 60 + Number(mins);
  const deadline = toMin(deadlineTime) - daysBefore * DAY;

  return (
    <form action={action} className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("Richieste in ritardo")}</h2>
        <p className="text-sm text-stone-600">
          {t("Dopo la scadenza gli atleti possono chiederti di essere inseriti: ricevi una notifica e accetti o rifiuti dalla pagina Disponibili. Entro lo stesso termine possono chiederti di cambiare una presenza già data. L'assenza invece vale subito e si può comunicare sempre.")}
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="late_enabled"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="h-4 w-4"
        />
        {t("Permetti le richieste in ritardo")}
      </label>
      {enabled && (
        <>
          <div className="flex flex-wrap items-end gap-3 text-sm">
            <span className="pb-2 text-stone-600">{t("Fino a")}</span>
            <div>
              <label className="label" htmlFor="late_hours">{t("Ore")}</label>
              <input
                id="late_hours"
                name="late_hours"
                type="number"
                min={0}
                max={48}
                className="input w-24"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="late_minutes">{t("Minuti")}</label>
              <select id="late_minutes" name="late_minutes" className="input w-24" value={mins} onChange={(e) => setMins(e.target.value)}>
                {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <span className="pb-2 text-stone-600">{t("prima dell'allenamento (0 = fino all'inizio)")}</span>
          </div>
          <ul className="text-sm text-stone-600">
            {SLOTS.map((s) => {
              const close = toMin(starts[s]) - before;
              return (
                <li key={s}>
                  <span className="capitalize">{t(s)}</span> {t("(inizio {time})", { time: starts[s] })}:{" "}
                  {close > deadline ? (
                    <>{t("richieste fino alle")} <strong>{describe(close, t)}</strong></>
                  ) : (
                    <span className="text-amber-800">
                      {t("nessuna richiesta possibile, il termine cade prima della scadenza delle presenze")}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva richieste")}</button>
        {state?.ok && <span className="text-sm text-emerald-700">✓ {state.ok}</span>}
        {state?.error && <span className="text-sm text-red-700">{state.error}</span>}
      </div>
    </form>
  );
}
