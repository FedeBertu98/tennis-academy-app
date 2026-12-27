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
  athletes: string[];
  /** note per atleta: athleteId -> nota */
  notes: Record<string, string>;
  coaches: string[];
};

export type PoolAthlete = {
  id: string;
  name: string;
  ranking: string;
  sex: "M" | "F" | null;
  sortKey: number;
  slots: Partial<Record<Slot, Preferences>>;
  /** fasce ottenute con una richiesta in ritardo accettata */
  late?: Slot[];
  /** fasce in cui ha comunicato l'assenza dopo la scadenza */
  absent?: Slot[];
  inactive?: boolean;
  stage?: boolean;
};

export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  a.start < b.end && b.start < a.end;

export type Issues = {
  /** sessioni senza allenatore, raccolte per campo (impediscono la pubblicazione) */
  noCoach: { court: string; times: string[] }[];
  /** sovrapposizioni di campi o atleti (impediscono la pubblicazione) */
  conflicts: string[];
  /** avvisi per coppia sessione/atleta: chiave `${sessionId}|${athleteId}` */
  athleteWarnings: Record<string, string[]>;
  /** problemi per sessione (bloccanti o avvisi) */
  sessionProblems: Record<number, { blocking: string[]; warnings: string[] }>;
};

export function analyze(
  sessions: DraftSession[],
  courts: Map<number, { name: string; surface: string }>,
  athletes: Map<string, PoolAthlete>,
  names: Map<string, string>,
  /** assenze degli allenatori: `${idAllenatore}|${fascia}` */
  absentCoaches: Set<string>,
  surfaces: SurfaceInfo[],
  t: Translate,
): Issues {
  const noCoach = new Map<number, Issues["noCoach"][number]>();
  const conflicts: string[] = [];
  const athleteWarnings: Issues["athleteWarnings"] = {};
  const sessionProblems: Issues["sessionProblems"] = {};
  const prob = (id: number) => (sessionProblems[id] ??= { blocking: [], warnings: [] });
  const fmt = (s: DraftSession) => `${courts.get(s.court_id)?.name ?? t("Campo")} ${s.start}-${s.end}`;

  for (const s of sessions) {
    if (s.kind === "training" && s.coaches.length === 0) {
      prob(s.id).blocking.push(t("Manca l'allenatore"));
      const group = noCoach.get(s.court_id) ?? { court: courts.get(s.court_id)?.name ?? t("Campo"), times: [] };
      group.times.push(`${s.start}-${s.end}`);
      noCoach.set(s.court_id, group);
    }
  }

  // Allenatori assenti (solo avviso: l'admin può essersi accordato a voce)
  for (const s of sessions)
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
    for (const s of sessions) for (const p of s[key]) m.set(p, [...(m.get(p) ?? []), s]);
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
  for (const s of sessions) {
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
  const byCourt = [...noCoach].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([, group]) => group);

  return { noCoach: byCourt, conflicts, athleteWarnings, sessionProblems };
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
