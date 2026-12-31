import type { Key } from "./i18n";
import type { Profile } from "./types";

/** Funzioni da admin che si possono dare a un allenatore o a un preparatore (migration 32). */
export const PERMISSIONS = ["schedule", "announcements", "absences", "stats", "courts"] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABEL: Record<Permission, Key> = {
  schedule: "Disponibili e orario",
  announcements: "Inviare comunicazioni",
  absences: "Assenze di tutto lo staff",
  stats: "Statistiche",
  courts: "Campi e fasce standard",
};

export const PERMISSION_HELP: Record<Permission, Key> = {
  schedule: "Gestisce i disponibili, risponde alle richieste, compone e pubblica l'orario, annulla per pioggia. Non può modificare i giorni passati.",
  announcements: "Scrive avvisi a chi vuole. Può modificare o eliminare solo i propri.",
  absences: "Vede le assenze di tutti con il motivo, le segna e le toglie.",
  stats: "Consulta le presenze di tutti gli atleti, nel tennis e nella preparazione fisica, con le note dei preparatori.",
  courts: "Modifica campi, superfici, numero di atleti per campo e fasce standard.",
};

export function isPermission(v: unknown): v is Permission {
  return PERMISSIONS.includes(v as Permission);
}

/** true per gli admin e per chi dello staff ha quel permesso. Il database fa lo stesso controllo (has_permission). */
export function can(person: Pick<Profile, "role" | "permissions">, permission: Permission) {
  if (person.role === "admin") return true;
  return (person.role === "coach" || person.role === "trainer") && person.permissions.includes(permission);
}
