import {
  SURFACE_LABEL,
  slotOf,
  timePrefText,
  type CourtSurface,
  type Preferences,
  type Slot,
} from "./types";

export type DraftSession = {
  id: number;
  court_id: number;
  start: string; // HH:MM
  end: string;
  label: string | null;
  athletes: string[];
  coaches: string[];
};

export type PoolAthlete = {
  id: string;
  name: string;
  ranking: string;
  sortKey: number;
  slots: Partial<Record<Slot, Preferences>>;
};

const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  a.start < b.end && b.start < a.end;

export type Issues = {
  blocking: string[];
  /** avvisi per coppia sessione/atleta: chiave `${sessionId}|${athleteId}` */
  athleteWarnings: Record<string, string[]>;
  /** problemi per sessione (bloccanti o avvisi) */
  sessionProblems: Record<number, { blocking: string[]; warnings: string[] }>;
};

export function analyze(
  sessions: DraftSession[],
  courts: Map<number, { name: string; surface: CourtSurface }>,
  athletes: Map<string, PoolAthlete>,
  names: Map<string, string>,
): Issues {
  const blocking: string[] = [];
  const athleteWarnings: Issues["athleteWarnings"] = {};
  const sessionProblems: Issues["sessionProblems"] = {};
  const prob = (id: number) => (sessionProblems[id] ??= { blocking: [], warnings: [] });
  const fmt = (s: DraftSession) => `${courts.get(s.court_id)?.name ?? "Campo"} ${s.start}-${s.end}`;

  for (const s of sessions) {
    if (s.coaches.length === 0) {
      prob(s.id).blocking.push("Manca l'allenatore");
      blocking.push(`${fmt(s)}: manca l'allenatore`);
    }
  }

  // Sovrapposizioni sullo stesso campo
  for (let i = 0; i < sessions.length; i++)
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i], b = sessions[j];
      if (a.court_id === b.court_id && overlaps(a, b)) {
        prob(a.id).blocking.push(`Si sovrappone a ${b.start}-${b.end} sullo stesso campo`);
        prob(b.id).blocking.push(`Si sovrappone a ${a.start}-${a.end} sullo stesso campo`);
        blocking.push(`${fmt(a)} e ${fmt(b)} si sovrappongono sullo stesso campo`);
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
          const n = names.get(pid) ?? "Atleta";
          blocking.push(`${n} è in due sessioni sovrapposte (${fmt(list[i])} e ${fmt(list[j])})`);
          for (const s of [list[i], list[j]])
            (athleteWarnings[`${s.id}|${pid}`] ??= []).push("In un'altra sessione alla stessa ora");
        }
  for (const [pid, list] of byPerson("coaches"))
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        if (overlaps(list[i], list[j])) {
          const n = names.get(pid) ?? "Allenatore";
          prob(list[i].id).warnings.push(`${n} è anche su ${fmt(list[j])}`);
          prob(list[j].id).warnings.push(`${n} è anche su ${fmt(list[i])}`);
        }

  // Preferenze degli atleti (solo avvisi: l'admin può forzarle)
  for (const s of sessions) {
    const court = courts.get(s.court_id);
    const slot = slotOf(s.start);
    for (const aid of s.athletes) {
      const w: string[] = [];
      const prefs = athletes.get(aid)?.slots[slot];
      if (!prefs) {
        w.push(`Non ha dato disponibilità per la ${slot}`);
      } else {
        if (court && prefs.surface !== "indifferente" && prefs.surface !== court.surface)
          w.push(`Preferisce ${SURFACE_LABEL[prefs.surface].toLowerCase()}`);
        const from = prefs.time_from?.slice(0, 5);
        const to = prefs.time_to?.slice(0, 5);
        const tooEarly = (prefs.time_pref === "dopo" || prefs.time_pref === "tra") && from && s.start < from;
        const tooLate = (prefs.time_pref === "prima" || prefs.time_pref === "tra") && to && s.end > to;
        if (tooEarly || tooLate) w.push(`Ha chiesto ${timePrefText(prefs)}`);
      }
      if (w.length) (athleteWarnings[`${s.id}|${aid}`] ??= []).push(...w);
    }
  }

  return { blocking, athleteWarnings, sessionProblems };
}

/** Rappresentazione normalizzata per confrontare bozza e versione pubblicata. */
export function fingerprint(
  sessions: { court: number; start: string; end: string; label: string | null; athletes: string[]; coaches: string[] }[],
) {
  return JSON.stringify(
    sessions
      .map((s) => ({ ...s, label: s.label ?? null, athletes: [...s.athletes].sort(), coaches: [...s.coaches].sort() }))
      .sort((a, b) => a.court - b.court || a.start.localeCompare(b.start)),
  );
}
