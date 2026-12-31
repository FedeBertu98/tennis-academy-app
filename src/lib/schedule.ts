import type { CourtLimits } from "./court-limits";
import type { Translate } from "./i18n";
import { surfaceName, type SurfaceInfo } from "./surfaces";
import {
  slotOf,
  timePrefText,
  type SessionKind,
  type Preferences,
  type Slot,
} from "./types";

export type DraftSession = {
  id: number;
  kind: SessionKind;
  court_id: number;
  start: string; // HH:MM
  end: string;
  label: string | null;
  /** id degli atleti e, con guestKey(), degli ospiti */
  athletes: string[];
  /** note per atleta: athleteId -> nota */
  notes: Record<string, string>;
  coaches: string[];
  /** annullata per pioggia, con l'eventuale messaggio */
  cancelled?: boolean;
  cancelMessage?: string | null;
};

export type PoolAthlete = {
  id: string;
  name: string;
  ranking: string;
  sex: "M" | "F" | null;
  slots: Partial<Record<Slot, Preferences>>;
  /** fasce ottenute con una richiesta in ritardo accettata */
  late?: Slot[];
  /** fasce in cui ha comunicato l'assenza dopo la scadenza */
  absent?: Slot[];
  inactive?: boolean;
  stage?: boolean;
  /** ospite per un solo allenamento, senza account */
  guest?: boolean;
  /** massimo di sessioni settimanali e quante ne ha già negli altri giorni della settimana */
  weekly?: { max: number; otherDays: number };
};

export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  a.start < b.end && b.start < a.end;

type CourtTimes = { court: string; times: string[] };

export type Issues = {
  /** sessioni senza allenatore, raccolte per campo (impediscono la pubblicazione) */
  noCoach: CourtTimes[];
  /** sovrapposizioni di campi o atleti (impediscono la pubblicazione) */
  conflicts: string[];
  /** sessioni sotto il minimo di atleti del campo (solo avviso) */
  tooFew: CourtTimes[];
  /** sessioni sopra il massimo (impediscono la pubblicazione) */
  tooMany: CourtTimes[];
  /** avvisi per coppia sessione/atleta: chiave `${sessionId}|${athleteId}` */
  athleteWarnings: Record<string, string[]>;
  /** problemi per sessione (bloccanti o avvisi) */
  sessionProblems: Record<number, { blocking: string[]; warnings: string[] }>;
};

export function analyze(
  sessions: DraftSession[],
  courts: Map<number, { name: string; surface: string } & CourtLimits>,
  athletes: Map<string, PoolAthlete>,
  names: Map<string, string>,
  /** assenze degli allenatori: `${idAllenatore}|${fascia}` */
  absentCoaches: Set<string>,
  surfaces: SurfaceInfo[],
  t: Translate,
): Issues {
  const noCoach = new Map<number, CourtTimes>();
  const tooFew = new Map<number, CourtTimes>();
  const tooMany = new Map<number, CourtTimes>();
  const collect = (groups: Map<number, CourtTimes>, s: DraftSession, note = "") => {
    const group = groups.get(s.court_id) ?? { court: courts.get(s.court_id)?.name ?? t("Campo"), times: [] };
    group.times.push(`${s.start}-${s.end}${note}`);
    groups.set(s.court_id, group);
  };
  const conflicts: string[] = [];
  const athleteWarnings: Issues["athleteWarnings"] = {};
  const sessionProblems: Issues["sessionProblems"] = {};
  const prob = (id: number) => (sessionProblems[id] ??= { blocking: [], warnings: [] });
  const fmt = (s: DraftSession) => `${courts.get(s.court_id)?.name ?? t("Campo")} ${s.start}-${s.end}`;

  // Le sessioni annullate occupano ancora il campo, ma atleti e allenatori sono liberi
  const active = sessions.filter((s) => !s.cancelled);

  for (const s of active) {
    if (s.kind === "training" && s.coaches.length === 0) {
      prob(s.id).blocking.push(t("Manca l'allenatore"));
      collect(noCoach, s);
    }
  }

  // Atleti per campo: sotto il minimo avvisa, sopra il massimo blocca. Le sessioni ancora vuote non contano.
  for (const s of active) {
    const court = courts.get(s.court_id);
    const n = s.athletes.length;
    if (s.kind !== "training" || !court || n === 0) continue;
    if (court.min_athletes !== null && n < court.min_athletes) {
      prob(s.id).warnings.push(t("Pochi atleti: {n}, minimo {min}", { n, min: court.min_athletes }));
      collect(tooFew, s, ` (${n})`);
    } else if (court.max_athletes !== null && n > court.max_athletes) {
      prob(s.id).blocking.push(t("Troppi atleti: {n}, massimo {max}", { n, max: court.max_athletes }));
      collect(tooMany, s, ` (${n})`);
    }
  }

  // Allenatori assenti (solo avviso: l'admin può essersi accordato a voce)
  for (const s of active)
    for (const c of s.coaches)
      if (absentCoaches.has(`${c}|${slotOf(s.start)}`))
        prob(s.id).warnings.push(t("{name} ha segnato l'assenza", { name: names.get(c) ?? t("Allenatore") }));

  // Sovrapposizioni sullo stesso campo
  for (let i = 0; i < sessions.length; i++)
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i], b = sessions[j];
      if (a.court_id === b.court_id && overlaps(a, b)) {
        if (a.kind === "blocked" && b.kind === "blocked") continue;
        const why = a.kind === "blocked" || b.kind === "blocked" ? t("il campo è occupato") : t("si sovrappongono sullo stesso campo");
        prob(a.id).blocking.push(t("In conflitto con {time}: {why}", { time: `${b.start}-${b.end}`, why }));
        prob(b.id).blocking.push(t("In conflitto con {time}: {why}", { time: `${a.start}-${a.end}`, why }));
        conflicts.push(t("{a} e {b}: {why}", { a: fmt(a), b: fmt(b), why }));
      }
    }

  // Atleti in due sessioni sovrapposte (bloccante), allenatori (avviso)
  const byPerson = (key: "athletes" | "coaches") => {
    const m = new Map<string, DraftSession[]>();
    for (const s of active) for (const p of s[key]) m.set(p, [...(m.get(p) ?? []), s]);
    return m;
  };
  for (const [pid, list] of byPerson("athletes"))
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        if (overlaps(list[i], list[j])) {
          const n = names.get(pid) ?? t("Atleta");
          conflicts.push(t("{name} è in due sessioni sovrapposte ({a} e {b})", { name: n, a: fmt(list[i]), b: fmt(list[j]) }));
          for (const s of [list[i], list[j]])
            (athleteWarnings[`${s.id}|${pid}`] ??= []).push(t("In un'altra sessione alla stessa ora"));
        }
  for (const [pid, list] of byPerson("coaches"))
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        if (overlaps(list[i], list[j])) {
          const n = names.get(pid) ?? t("Allenatore");
          prob(list[i].id).warnings.push(t("{name} è anche su {session}", { name: n, session: fmt(list[j]) }));
          prob(list[j].id).warnings.push(t("{name} è anche su {session}", { name: n, session: fmt(list[i]) }));
        }

  // Preferenze degli atleti (solo avvisi: l'admin può forzarle)
  for (const s of active) {
    const court = courts.get(s.court_id);
    const slot = slotOf(s.start);
    for (const aid of s.athletes) {
      const w: string[] = [];
      const prefs = athletes.get(aid)?.slots[slot];
      if (athletes.get(aid)?.absent?.includes(slot)) {
        w.push(t("Ha comunicato l'assenza"));
      } else if (!prefs) {
        w.push(t(slot === "mattina" ? "Non ha dato disponibilità per la mattina" : "Non ha dato disponibilità per il pomeriggio"));
      } else {
        if (court && prefs.surface !== "indifferente" && prefs.surface !== court.surface)
          w.push(t("Preferisce {surface}", { surface: surfaceName(surfaces, prefs.surface, t).toLowerCase() }));
        const from = prefs.time_from?.slice(0, 5);
        const to = prefs.time_to?.slice(0, 5);
        const tooEarly = (prefs.time_pref === "dopo" || prefs.time_pref === "tra") && from && s.start < from;
        const tooLate = (prefs.time_pref === "prima" || prefs.time_pref === "tra") && to && s.end > to;
        if (tooEarly || tooLate) w.push(t("Ha chiesto {pref}", { pref: timePrefText(prefs, t) ?? "" }));
      }
      if (w.length) (athleteWarnings[`${s.id}|${aid}`] ??= []).push(...w);
    }
  }

  // stesso ordine dei campi nella pagina
  const order = [...courts.keys()];
  const byCourt = (groups: Map<number, CourtTimes>) =>
    [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([, group]) => group);

  return { noCoach: byCourt(noCoach), tooFew: byCourt(tooFew), tooMany: byCourt(tooMany), conflicts, athleteWarnings, sessionProblems };
}

/** Rappresentazione normalizzata per confrontare bozza e versione pubblicata. */
export function fingerprint(
  sessions: {
    kind: string;
    court: number;
    start: string;
    end: string;
    label: string | null;
    athletes: string[]; // "id|nota"
    coaches: string[];
  }[],
) {
  return JSON.stringify(
    sessions
      .map((s) => ({ ...s, label: s.label ?? null, athletes: [...s.athletes].sort(), coaches: [...s.coaches].sort() }))
      .sort((a, b) => a.court - b.court || a.start.localeCompare(b.start)),
  );
}
