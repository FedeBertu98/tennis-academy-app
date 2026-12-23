import type { Key } from "./i18n";
import type { Profile, RankingType } from "./types";

/** Classifiche FITP dalla più alta alla più bassa. */
export const FITP_RANKINGS = [
  "1",
  "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8",
  "3.1", "3.2", "3.3", "3.4", "3.5",
  "4.1", "4.2", "4.3", "4.4", "4.5", "4.6",
  "4.NC",
];

export function rankingLabel(type: RankingType, value: string | null) {
  if (type === "nc" || !value) return "NC";
  if (type === "fitp") return `FITP ${value}`;
  return value;
}

/**
 * Chiave di ordinamento: numero più basso = giocatore più forte.
 * Internazionali prima (ordinati per numero), poi FITP, poi non classificati.
 */
export function rankingSortKey(p: Pick<Profile, "ranking_type" | "ranking_value">) {
  if (p.ranking_type === "internazionale") {
    const n = parseInt((p.ranking_value ?? "").replace(/\D+/g, ""), 10);
    return Number.isFinite(n) ? n / 100000 : 0.99;
  }
  if (p.ranking_type === "fitp" && p.ranking_value) {
    const i = FITP_RANKINGS.indexOf(p.ranking_value);
    if (i >= 0) return 1 + i;
  }
  return 1000;
}

/** Fascia di livello usata per i filtri. */
export type RankingGroup = "int" | "1-2" | "3" | "4" | "nc";

export const RANKING_GROUPS: { id: RankingGroup; label: Key }[] = [
  { id: "int", label: "Internazionali" },
  { id: "1-2", label: "1ª e 2ª cat." },
  { id: "3", label: "3ª cat." },
  { id: "4", label: "4ª cat." },
  { id: "nc", label: "NC" },
];

export function rankingGroup(p: Pick<Profile, "ranking_type" | "ranking_value">): RankingGroup {
  if (p.ranking_type === "internazionale") return "int";
  if (p.ranking_type === "fitp" && p.ranking_value) {
    if (p.ranking_value === "1" || p.ranking_value.startsWith("2.")) return "1-2";
    if (p.ranking_value.startsWith("3.")) return "3";
    if (p.ranking_value === "4.NC") return "nc";
    if (p.ranking_value.startsWith("4.")) return "4";
  }
  return "nc";
}
