"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang";
import { WEEKLY_MAX } from "@/lib/weekly-limits";
import { saveWeeklyLimit } from "./actions";
import { Feedback } from "./feedback";

/** Massimo di sessioni settimanali di un atleta: lo imposta l'admin, l'atleta non lo vede. */
export function WeeklyLimitForm({ id, max }: { id: string; max: number | null }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveWeeklyLimit, {});
  return (
    <form action={action} className="card space-y-3">
      <div>
        <h2 className="font-semibold">{t("Massimo di sessioni settimanali")}</h2>
        <p className="text-sm text-stone-600">
          {t("Se lo supera vedi un avviso in Orario e in Disponibili, ma non si blocca nulla. L'atleta non vede questo numero.")}
        </p>
      </div>
      <input type="hidden" name="id" value={id} />
      <div>
        <label className="label" htmlFor="max_sessions">{t("Sessioni a settimana, da lunedì a domenica")}</label>
        <input
          // la key rimette il numero salvato: dopo un'azione React riporta il campo al valore iniziale
          key={max}
          id="max_sessions"
          name="max_sessions"
          type="number"
          inputMode="numeric"
          min={1}
          max={WEEKLY_MAX}
          step={1}
          className="input w-28"
          defaultValue={max ?? ""}
          placeholder="–"
        />
        <p className="mt-1 text-xs text-stone-500">{t("Vuoto = nessun massimo.")}</p>
      </div>
      <Feedback state={state} />
      <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva massimo")}</button>
    </form>
  );
}
