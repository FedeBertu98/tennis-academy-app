import type { Key } from "./i18n";
import type { Profile } from "./types";

/** Classifiche FITP dalla più alta alla più bassa. */
export const FITP_RANKINGS = [
  "1",
  "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8",
  "3.1", "3.2", "3.3", "3.4", "3.5",
  "4.1", "4.2", "4.3", "4.4", "4.5", "4.6",
  "4.NC",
];

type Rankings = Pick<Profile, "ranking_fitp" | "ranking_int">;

/** Le classifiche del giocatore, es. "FITP 2.4 · ATP 450"; "NC" se non ne ha. */
export function rankingLabel(p: Rankings) {
  return [p.ranking_fitp && `FITP ${p.ranking_fitp}`, p.ranking_int].filter(Boolean).join(" · ") || "NC";
}

/**
 * Chiave di ordinamento: numero più basso = giocatore più forte.
 * Conta la classifica FITP, che permette di confrontare tutti; a parità, prima chi ha anche
 * quella internazionale. Chi ha solo l'internazionale sta in cima, chi non ne ha in fondo.
 */
export function rankingSortKey(p: Rankings) {
  const n = parseInt((p.ranking_int ?? "").replace(/\D+/g, ""), 10);
  const int = Number.isFinite(n) ? Math.min(n / 100000, 0.98) : 0.98;
  const i = p.ranking_fitp ? FITP_RANKINGS.indexOf(p.ranking_fitp) : -1;
  if (i >= 0) return 1 + i + (p.ranking_int ? int : 0.99);
  return p.ranking_int ? int : 1000;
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

/** Chi ha entrambe le classifiche rientra sia tra gli internazionali sia nella sua categoria FITP. */
export function inRankingGroup(p: Rankings, group: RankingGroup) {
  const fitp = p.ranking_fitp ?? "";
  switch (group) {
    case "int":
      return Boolean(p.ranking_int);
    case "1-2":
      return fitp === "1" || fitp.startsWith("2.");
    case "3":
      return fitp.startsWith("3.");
    case "4":
      return fitp.startsWith("4.") && fitp !== "4.NC";
    case "nc":
      return fitp === "4.NC" || (!fitp && !p.ranking_int);
  }
}
