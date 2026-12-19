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
};

export const ROLE_LABEL: Record<Role, string> = {
  athlete: "Atleta",
  coach: "Allenatore",
  admin: "Amministratore",
};
