import { FITP_RANKINGS } from "./ranking";
import type { Profile } from "./types";

/** Un compagno di campo, dalla funzione athlete_partners (migration 42). */
export type Partner = {
  id: string;
  /** allenamenti insieme nel periodo scelto */
  sessions: number;
  last_day: string | null;
  /** allenamenti insieme da sempre */
  ever: number;
};

type Level = Pick<Profile, "ranking_fitp" | "ranking_int" | "utr" | "sex">;

/** Quante classifiche FITP di differenza valgono ancora "livello simile", es. 3.2 con 2.8 e 3.4. */
const FITP_RANGE = 2;
const UTR_RANGE = 1;

/** Posizione nella scala FITP; "4.NC" conta come chi non ha la classifica. */
function fitpIndex(p: Level) {
  return p.ranking_fitp && p.ranking_fitp !== "4.NC" ? FITP_RANKINGS.indexOf(p.ranking_fitp) : -1;
}

/**
 * Quanto sono lontani due atleti (0 = stesso livello), null se il livello non è simile o non si può confrontare.
 * Conta la prima classifica che hanno in comune: FITP, poi UTR, poi internazionale. Chi non ne ha si confronta con chi non ne ha.
 * Solo tra atleti dello stesso sesso: a pari classifica il livello non è lo stesso.
 */
export function levelDistance(a: Level, b: Level): number | null {
  if (a.sex && b.sex && a.sex !== b.sex) return null;
  const [fa, fb] = [fitpIndex(a), fitpIndex(b)];
  if (fa >= 0 && fb >= 0) return within(Math.abs(fa - fb), FITP_RANGE);
  if (a.utr && b.utr) return within(Math.abs(a.utr - b.utr), UTR_RANGE);
  if (a.ranking_int && b.ranking_int) return 0;
  const unranked = (p: Level, f: number) => f < 0 && !p.utr && !p.ranking_int;
  return unranked(a, fa) && unranked(b, fb) ? 0 : null;
}

const within = (distance: number, range: number) => (distance <= range ? distance : null);
