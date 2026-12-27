import type { Key } from "./i18n";

/** Categorie di età usate dall'academy, dalla più grande alla più piccola. */
export type AgeGroup = "over18" | "u18" | "u16" | "u14" | "u12" | "u10";

export const AGE_GROUPS: { id: AgeGroup; label: Key }[] = [
  { id: "over18", label: "Over 18" },
  { id: "u18", label: "U18" },
  { id: "u16", label: "U16" },
  { id: "u14", label: "U14" },
  { id: "u12", label: "U12" },
  { id: "u10", label: "U10" },
];

/** Categorie di classifica per gli allenatori: più fini dei gruppi usati nei filtri (RANKING_GROUPS). */
export type RankingCategory = "atp-wta" | "itf" | "2" | "3" | "4" | "nc";

export const RANKING_CATEGORIES: { id: RankingCategory; label: Key }[] = [
  { id: "atp-wta", label: "ATP/WTA" },
  { id: "itf", label: "ITF" },
  { id: "2", label: "2ª cat." },
  { id: "3", label: "3ª cat." },
  { id: "4", label: "4ª cat." },
  { id: "nc", label: "NC" },
];
