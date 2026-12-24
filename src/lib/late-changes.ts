import type { Translate } from "./i18n";
import { SURFACE_LABEL, slotOf, timePrefText, type Preferences, type PublishedSnapshot, type Slot } from "./types";

export type Absence = { athlete_id: string; day: string; slot: Slot; reason: string | null };

/** Richiesta di cambiare una presenza già data: vale solo se l'admin la accetta. */
export type ChangeRequest = Preferences & {
  id: number;
  athlete_id: string;
  day: string;
  slot: Slot;
  new_slot: Slot;
  /** perché chiede il cambio */
  reason: string | null;
  status: "pending" | "accepted" | "rejected";
};

/** Motivo di un'assenza o di un cambio: sempre obbligatorio. */
export const REASON_MAX = 300;

/** Preferenze di una presenza in una riga, es. "Terra rossa · dopo le 16:00 · “esco da scuola”". */
export function preferencesText(p: Preferences, t: Translate) {
  const parts = [
    p.surface !== "indifferente" && t(SURFACE_LABEL[p.surface]),
    timePrefText(p, t),
    p.note && `“${p.note}”`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : t("nessuna preferenza");
}

/** Che cosa chiede l'atleta: la nuova fascia, se cambia, e le preferenze. */
export function changeText(r: Preferences & Pick<ChangeRequest, "slot" | "new_slot">, t: Translate) {
  return (r.new_slot !== r.slot ? `${t("passare a: {slot}", { slot: t(r.new_slot) })} · ` : "") + preferencesText(r, t);
}

/** Allenamenti dell'orario pubblicato in cui c'è l'atleta, in quella fascia. */
export function scheduledSessions(snapshot: PublishedSnapshot | null | undefined, athleteId: string, slot: Slot) {
  return (snapshot?.sessions ?? []).filter(
    (s) => s.kind !== "blocked" && slotOf(s.start) === slot && s.athletes.some((a) => a.id === athleteId),
  );
}
