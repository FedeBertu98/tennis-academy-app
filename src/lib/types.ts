import type { Key, Translate } from "./i18n";
import type { Permission } from "./permissions";

export type Role = "athlete" | "coach" | "trainer" | "admin" | "pending";
export type Slot = "mattina" | "pomeriggio";

export const SLOTS: Slot[] = ["mattina", "pomeriggio"];

export type Profile = {
  id: string;
  role: Role;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  ranking_fitp: string | null; // es. "2.4"
  ranking_int: string | null; // es. "ATP 350"
  utr: number | null; // Universal Tennis Rating, es. 8.25
  sex: Sex | null;
  /** funzioni da admin date a chi è nello staff: si controllano con can() */
  permissions: Permission[];
};

export type Sex = "M" | "F";
export const SEX_LABEL: Record<Sex, Key> = { M: "Maschile", F: "Femminile" };

export const ROLE_LABEL: Record<Role, Key> = {
  athlete: "Atleta",
  coach: "Allenatore",
  trainer: "Preparatore fisico",
  admin: "Amministratore",
  pending: "In attesa di approvazione",
};

/** Ruoli che un admin può assegnare ("pending" è solo lo stato di chi aspetta l'approvazione). */
export const ASSIGNABLE_ROLES = ["athlete", "coach", "trainer", "admin"] as const satisfies Role[];
export function isAssignableRole(v: unknown): v is (typeof ASSIGNABLE_ROLES)[number] {
  return ASSIGNABLE_ROLES.includes(v as (typeof ASSIGNABLE_ROLES)[number]);
}

/** Ruoli che si possono chiedere in registrazione: li deve approvare un admin. */
export const REQUESTABLE_ROLES = ["coach", "trainer"] as const satisfies Role[];
export type RequestableRole = (typeof REQUESTABLE_ROLES)[number];
export function isRequestableRole(v: unknown): v is RequestableRole {
  return REQUESTABLE_ROLES.includes(v as RequestableRole);
}

/** "indifferente" oppure la chiave di una superficie dell'elenco (vedi surfaces.ts). */
export type Surface = string;
export type TimePref = "nessuna" | "dopo" | "prima" | "tra";

export const TIME_PREF_LABEL: Record<TimePref, Key> = {
  nessuna: "Nessuna esigenza",
  dopo: "Dopo le…",
  prima: "Prima delle…",
  tra: "Dalle… alle…",
};

export type Preferences = {
  surface: Surface;
  time_pref: TimePref;
  time_from: string | null; // "HH:MM"
  time_to: string | null;
  note: string | null;
};

export function timePrefText(p: Pick<Preferences, "time_pref" | "time_from" | "time_to">, t: Translate) {
  const hm = (s: string | null) => (s ?? "").slice(0, 5);
  switch (p.time_pref) {
    case "dopo":
      return t("dopo le {time}", { time: hm(p.time_from) });
    case "prima":
      return t("prima delle {time}", { time: hm(p.time_to) });
    case "tra":
      return t("dalle {from} alle {to}", { from: hm(p.time_from), to: hm(p.time_to) });
    default:
      return null;
  }
}

export type Court = {
  id: number;
  name: string;
  surface: string;
  active: boolean;
  sort_order: number;
  /** atleti per sessione: il minimo avvisa, il massimo blocca la pubblicazione; null = nessun limite */
  min_athletes: number | null;
  max_athletes: number | null;
};

/** Le sessioni che iniziano prima di quest'ora contano come "mattina". */
export const MORNING_END = "14:00";

export function slotOf(start: string): Slot {
  return start.slice(0, 5) < MORNING_END ? "mattina" : "pomeriggio";
}

/** Presenza alla preparazione fisica, con il tipo di allenamento svolto. */
export type FitnessRecord = {
  id: number;
  athlete_id: string;
  first_name: string;
  last_name: string;
  slot: Slot;
  types: string[];
  note: string | null;
  /** svolta male o non completata: non conta nel riepilogo */
  negative: boolean;
  recorded_by_name: string | null;
};

/** Orario pubblicato (fotografia salvata al momento della pubblicazione). */
export type SessionKind = "training" | "blocked";

/** Chi viene per un solo allenamento, senza account. */
export type Guest = { id: number; name: string; level: string | null; note?: string | null };

/** Ospite tra i disponibili di un giorno; le preferenze non finiscono nell'orario pubblicato. */
export type GuestRow = Pick<Guest, "id" | "name" | "level"> & Preferences & { slot: Slot };

export type PublishedSession = {
  id: number;
  kind?: SessionKind;
  court: { id: number; name: string; surface: string };
  start: string;
  end: string;
  label: string | null;
  athletes: { id: string; name: string; note?: string | null }[];
  /** assente negli orari pubblicati prima della migration 28 */
  guests?: Guest[];
  coaches: { id: string; name: string }[];
  /** annullata per pioggia: resta visibile ma non si gioca (assente prima della migration 31) */
  cancelled?: boolean;
  cancel_message?: string | null;
};
export type PublishedSnapshot = { sessions: PublishedSession[] };
