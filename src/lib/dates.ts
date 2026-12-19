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

export function formatDay(iso: string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("it-IT", {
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
