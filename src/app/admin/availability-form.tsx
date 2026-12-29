"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang";
import { useSurfaces } from "@/components/surfaces";
import { preferableSurfaces, surfaceName } from "@/lib/surfaces";
import { adminSaveAvailability } from "./actions";
import { TIME_PREF_LABEL, type Preferences, type Slot, type TimePref } from "@/lib/types";

type Option = { id: string; label: string };

/** Superficie, esigenze di orario e nota: gli stessi campi per atleti e ospiti (vedi preferencesFrom). */
export function PreferenceFields({ initial }: { initial?: Preferences }) {
  const t = useT();
  const { surfaces, offered } = useSurfaces();
  const [timePref, setTimePref] = useState<TimePref>(initial?.time_pref ?? "nessuna");
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <select name="surface" className="input py-1" defaultValue={initial?.surface ?? "indifferente"} aria-label={t("Superficie")}>
          {preferableSurfaces(offered, initial?.surface ?? "indifferente").map((s) => (
            <option key={s} value={s}>{surfaceName(surfaces, s, t)}</option>
          ))}
        </select>
        <select
          name="time_pref"
          className="input py-1"
          value={timePref}
          onChange={(e) => setTimePref(e.target.value as TimePref)}
          aria-label={t("Esigenze di orario")}
        >
          {(Object.keys(TIME_PREF_LABEL) as TimePref[]).map((p) => <option key={p} value={p}>{t(TIME_PREF_LABEL[p])}</option>)}
        </select>
        {(timePref === "dopo" || timePref === "tra") && (
          <input type="time" name="time_from" className="input py-1" defaultValue={initial?.time_from?.slice(0, 5) ?? ""} required aria-label={t(timePref === "dopo" ? "Dopo le" : "Dalle")} />
        )}
        {(timePref === "prima" || timePref === "tra") && (
          <input type="time" name="time_to" className="input py-1" defaultValue={initial?.time_to?.slice(0, 5) ?? ""} required aria-label={t(timePref === "prima" ? "Prima delle" : "Alle")} />
        )}
      </div>
      <input name="note" className="input py-1" maxLength={300} placeholder={t("Nota (facoltativa)")} defaultValue={initial?.note ?? ""} />
    </>
  );
}

/** Modulo admin: aggiunge un atleta a una fascia (con preferenze) o modifica quelle esistenti. */
export function AdminAvailabilityForm({
  day,
  slot,
  athletes,
  athleteId,
  initial,
  onDone,
}: {
  day: string;
  slot: Slot;
  /** modalità "aggiungi": elenco atleti tra cui scegliere */
  athletes?: Option[];
  /** modalità "modifica": atleta fisso */
  athleteId?: string;
  initial?: Preferences;
  onDone?: () => void;
}) {
  const t = useT();
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState<{ error?: string; ok?: boolean }, FormData>(
    async (prev, fd) => {
      const res = await adminSaveAvailability(prev, fd);
      if (res.ok) {
        if (onDone) onDone();
        else setFormKey((k) => k + 1);
      }
      return res;
    },
    {},
  );

  return (
    <form key={formKey} action={action} className="space-y-2 text-sm">
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="slot" value={slot} />
      {athleteId ? (
        <input type="hidden" name="athlete_id" value={athleteId} />
      ) : (
        <select name="athlete_id" className="input py-1" required defaultValue="">
          <option value="" disabled>{t("Aggiungi atleta…")}</option>
          {athletes?.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
      )}
      <PreferenceFields initial={initial} />
      {state.error && <p className="text-xs text-red-700">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-secondary py-1" disabled={pending}>{t(athleteId ? "Salva" : "Aggiungi")}</button>
        {onDone && <button type="button" className="text-xs text-stone-500 underline" onClick={onDone}>{t("Annulla")}</button>}
      </div>
    </form>
  );
}

/** Pulsante ✎ che apre il modulo di modifica delle preferenze di un atleta. */
export function EditAvailability(props: { day: string; slot: Slot; athleteId: string; initial: Preferences }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className="text-stone-400 hover:text-stone-700" title={t("Modifica preferenze")} onClick={() => setOpen(true)}>
        ✎
      </button>
    );
  return (
    <div className="mt-2 w-full rounded-lg bg-stone-50 p-2">
      <AdminAvailabilityForm {...props} onDone={() => setOpen(false)} />
    </div>
  );
}
