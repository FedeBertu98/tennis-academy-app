import type { Key, Translate } from "./i18n";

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
  sex: Sex | null;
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

export type Surface = "indifferente" | "terra_rossa" | "cemento";
export type TimePref = "nessuna" | "dopo" | "prima" | "tra";

export const SURFACES: Surface[] = ["indifferente", "terra_rossa", "cemento"];
export const SURFACE_LABEL: Record<Surface, Key> = {
  indifferente: "Indifferente",
  terra_rossa: "Terra rossa",
  cemento: "Cemento",
};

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

export type CourtSurface = Exclude<Surface, "indifferente">;

export type Court = {
  id: number;
  name: string;
  surface: CourtSurface;
  active: boolean;
  sort_order: number;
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
  recorded_by_name: string | null;
};

/** Orario pubblicato (fotografia salvata al momento della pubblicazione). */
export type SessionKind = "training" | "blocked";

export type PublishedSession = {
  id: number;
  kind?: SessionKind;
  court: { id: number; name: string; surface: CourtSurface };
  start: string;
  end: string;
  label: string | null;
  athletes: { id: string; name: string; note?: string | null }[];
  coaches: { id: string; name: string }[];
};
export type PublishedSnapshot = { sessions: PublishedSession[] };
