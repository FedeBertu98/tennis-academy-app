import { LOCALE, type Lang } from "./i18n";

const TZ = "Europe/Rome";

/** Data odierna in Italia, formato YYYY-MM-DD. */
export function todayISO(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: TZ });
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDay(iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = {}) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(LOCALE[lang], {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    ...opts,
  });
}

export function isISODate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function romeOffsetMs(d: Date) {
  const wall = d.toLocaleString("sv-SE", { timeZone: TZ }).replace(" ", "T");
  return Date.parse(`${wall}Z`) - d.getTime();
}

/** "YYYY-MM-DDTHH:MM" (ora italiana) -> Date */
export function romeLocalToDate(local: string) {
  const guess = Date.parse(`${local}:00Z`);
  return new Date(guess - romeOffsetMs(new Date(guess)));
}

/** ISO/Date -> "YYYY-MM-DDTHH:MM" in ora italiana (per <input type="datetime-local">) */
export function toRomeLocal(d: string | Date) {
  return new Date(d).toLocaleString("sv-SE", { timeZone: TZ }).slice(0, 16).replace(" ", "T");
}

export function formatDeadline(d: string | Date, lang: Lang) {
  return new Date(d).toLocaleString(LOCALE[lang], {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
