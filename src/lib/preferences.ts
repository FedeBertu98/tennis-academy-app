import type { Key } from "./i18n";
import type { Preferences, TimePref } from "./types";

const TIME = /^\d{2}:\d{2}(:\d{2})?$/;

/** Valida le preferenze inviate dal browser. Restituisce un errore o i valori puliti. */
export function parsePreferences(input: Partial<Preferences>): { error: Key } | { value: Preferences } {
  const surface = String(input.surface ?? "indifferente");
  const time_pref = (input.time_pref ?? "nessuna") as TimePref;
  // che sia nell'elenco lo controlla il database
  if (!/^[a-z0-9_]{1,40}$/.test(surface)) return { error: "Superficie non valida" };
  if (!["nessuna", "dopo", "prima", "tra"].includes(time_pref)) return { error: "Esigenza di orario non valida" };

  const from = input.time_from && TIME.test(input.time_from) ? input.time_from.slice(0, 5) : null;
  const to = input.time_to && TIME.test(input.time_to) ? input.time_to.slice(0, 5) : null;
  const note = (input.note ?? "").trim().slice(0, 300) || null;

  if (time_pref === "dopo" && !from) return { error: "Indica dopo che ora puoi" };
  if (time_pref === "prima" && !to) return { error: "Indica entro che ora devi finire" };
  if (time_pref === "tra") {
    if (!from || !to) return { error: "Indica l'orario di inizio e di fine" };
    if (from >= to) return { error: "L'orario di inizio deve essere prima di quello di fine" };
  }

  return {
    value: {
      surface,
      time_pref,
      time_from: time_pref === "dopo" || time_pref === "tra" ? from : null,
      time_to: time_pref === "prima" || time_pref === "tra" ? to : null,
      note,
    },
  };
}
