export type Role = "athlete" | "coach" | "admin";
export type RankingType = "fitp" | "internazionale" | "nc";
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
  ranking_type: RankingType;
  ranking_value: string | null;
  sex: Sex | null;
};

export type Sex = "M" | "F";
export const SEX_LABEL: Record<Sex, string> = { M: "Maschile", F: "Femminile" };

export const ROLE_LABEL: Record<Role, string> = {
  athlete: "Atleta",
  coach: "Allenatore",
  admin: "Amministratore",
};

export type Surface = "indifferente" | "terra_rossa" | "cemento";
export type TimePref = "nessuna" | "dopo" | "prima" | "tra";

export const SURFACES: Surface[] = ["indifferente", "terra_rossa", "cemento"];
export const SURFACE_LABEL: Record<Surface, string> = {
  indifferente: "Indifferente",
  terra_rossa: "Terra rossa",
  cemento: "Cemento",
};

export const TIME_PREF_LABEL: Record<TimePref, string> = {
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

export function timePrefText(p: Pick<Preferences, "time_pref" | "time_from" | "time_to">) {
  const t = (s: string | null) => (s ?? "").slice(0, 5);
  switch (p.time_pref) {
    case "dopo":
      return `dopo le ${t(p.time_from)}`;
    case "prima":
      return `prima delle ${t(p.time_to)}`;
    case "tra":
      return `dalle ${t(p.time_from)} alle ${t(p.time_to)}`;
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
