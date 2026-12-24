import { addDays, isISODate, todayISO } from "./dates";
import { LOCALE, type Key, type Lang } from "./i18n";
import type { Slot } from "./types";

export type StatsDay = {
  day: string;
  athletes: number;
  morning: number;
  afternoon: number;
  scheduled: number;
};
export type StatsAthlete = {
  id: string;
  days: number;
  morning: number;
  afternoon: number;
  last_day: string | null;
  sessions: number;
  minutes: number;
  /** giorni di allenamento del periodo da quando l'atleta è iscritto */
  offered: number;
};
export type Stats = { days: StatsDay[]; athletes: StatsAthlete[] };

export type AthleteDay = {
  day: string;
  slots: Slot[];
  sessions: { court: string; start: string; end: string; minutes: number }[];
};

export const PERIODS = [
  { id: "7", label: "Ultimi 7 giorni" },
  { id: "30", label: "Ultimi 30 giorni" },
  { id: "mese", label: "Questo mese" },
  { id: "mese-scorso", label: "Mese scorso" },
  { id: "tutto", label: "Da sempre" },
] as const satisfies readonly { id: string; label: Key }[];

export type PeriodId = (typeof PERIODS)[number]["id"];
export type Period = { id: PeriodId | null; from: string; to: string; query: string };

const EVER = "2000-01-01";

/** Periodo scelto nell'indirizzo: ?periodo=… oppure ?dal=…&al=… (se manca, ultimi 30 giorni). */
export function parsePeriod(sp: Record<string, string | string[] | undefined>, today = todayISO()): Period {
  if (isISODate(sp.dal) && isISODate(sp.al) && isRealDate(sp.dal) && isRealDate(sp.al)) {
    const [from, to] = sp.dal <= sp.al ? [sp.dal, sp.al] : [sp.al, sp.dal];
    return { id: null, from, to: to > today ? today : to, query: `dal=${from}&al=${to}` };
  }
  const id = PERIODS.find((p) => p.id === sp.periodo)?.id ?? "30";
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = addDays(monthStart, -1);
  const [from, to] = {
    "7": [addDays(today, -6), today],
    "30": [addDays(today, -29), today],
    mese: [monthStart, today],
    "mese-scorso": [`${lastMonthEnd.slice(0, 7)}-01`, lastMonthEnd],
    tutto: [EVER, today],
  }[id];
  return { id, from, to, query: `periodo=${id}` };
}

function isRealDate(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

export const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

export function formatNumber(n: number, lang: Lang) {
  return n.toLocaleString(LOCALE[lang], { maximumFractionDigits: 1 });
}

/** 1 = lunedì … 7 = domenica */
export function isoWeekday(iso: string) {
  return new Date(`${iso}T12:00:00Z`).getUTCDay() || 7;
}

export type Grouping = "day" | "week" | "month";

/** Giorni singoli finché il grafico resta leggibile, poi medie per settimana o per mese. */
export function groupingFor(days: { day: string }[]): Grouping {
  if (days.length <= 23) return "day";
  const weeks = new Set(days.map((d) => bucketOf(d.day, "week"))).size;
  return weeks <= 26 ? "week" : "month";
}

/** Primo giorno del gruppo a cui appartiene la data. */
export function bucketOf(iso: string, grouping: Grouping) {
  if (grouping === "day") return iso;
  if (grouping === "month") return `${iso.slice(0, 7)}-01`;
  return addDays(iso, 1 - isoWeekday(iso));
}

export function groupBy<T extends { day: string }>(days: T[], key: (d: T) => string) {
  const m = new Map<string, T[]>();
  for (const d of days) {
    const k = key(d);
    const list = m.get(k);
    if (list) list.push(d);
    else m.set(k, [d]);
  }
  return m;
}
