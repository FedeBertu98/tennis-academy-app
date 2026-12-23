"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang";
import { saveReminder, type ReminderState } from "../actions";

export function ReminderForm({ minutes, onlyMissing }: { minutes: number | null; onlyMissing: boolean }) {
  const t = useT();
  const start = minutes ?? 120;
  const [enabled, setEnabled] = useState(minutes != null);
  const [hours, setHours] = useState(String(Math.floor(start / 60)));
  const [mins, setMins] = useState(String(start % 60 - ((start % 60) % 5)));
  const [missing, setMissing] = useState(onlyMissing);
  const [state, action, pending] = useActionState<ReminderState, FormData>(saveReminder, null);

  return (
    <form action={action} className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("Promemoria automatico")}</h2>
        <p className="text-sm text-stone-600">
          {t("Una notifica agli atleti quando manca il tempo indicato alla scadenza delle presenze di ogni giorno di allenamento (arriva a chi ha attivato le notifiche).")}
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="enabled"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="h-4 w-4"
        />
        {t("Attiva il promemoria")}
      </label>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <div>
          <label className="label" htmlFor="hours">{t("Ore prima")}</label>
          <input
            id="hours"
            name="hours"
            type="number"
            min={0}
            max={48}
            className="input w-24"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="minutes">{t("Minuti")}</label>
          <select id="minutes" name="minutes" className="input w-24" value={mins} onChange={(e) => setMins(e.target.value)}>
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <span className="pb-2 text-stone-600">{t("dalla scadenza")}</span>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="only_missing"
          checked={missing}
          onChange={(e) => setMissing(e.target.checked)}
          className="h-4 w-4"
        />
        {t("Solo a chi non ha ancora segnato la presenza per quel giorno")}
      </label>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva promemoria")}</button>
        {state?.ok && <span className="text-sm text-emerald-700">✓ {state.ok}</span>}
        {state?.error && <span className="text-sm text-red-700">{state.error}</span>}
      </div>
    </form>
  );
}
