import type { Translate } from "./i18n";
import type { Court } from "./types";

/** Limite più alto accettato, uguale al controllo nel database (migration 27). */
export const ATHLETES_LIMIT_MAX = 50;

export type CourtLimits = Pick<Court, "min_athletes" | "max_athletes">;

export function validLimits({ min_athletes: min, max_athletes: max }: CourtLimits) {
  const ok = (n: number | null) => n === null || (Number.isInteger(n) && n >= 1 && n <= ATHLETES_LIMIT_MAX);
  return ok(min) && ok(max) && (min === null || max === null || min <= max);
}

/** Es. "2-4 atleti", "min 2", "max 4"; null se il campo non ha limiti. */
export function limitsText({ min_athletes: min, max_athletes: max }: CourtLimits, t: Translate) {
  if (min !== null && max !== null) return min === max ? t("{n} atleti", { n: min }) : t("{min}-{max} atleti", { min, max });
  if (min !== null) return `min ${min}`;
  if (max !== null) return `max ${max}`;
  return null;
}
