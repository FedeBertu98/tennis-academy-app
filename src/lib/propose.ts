import type { AgeGroup, RankingCategory } from "./coach-group-options";
import { FITP_RANKINGS } from "./ranking";
import { overlaps } from "./schedule";
import type { TimeSlot } from "./slot-sets";
import { SLOTS, slotOf, type Court, type Preferences, type Profile, type Slot } from "./types";

/**
 * "Proponi orario": riempie una bozza con regole fisse, senza servizi esterni.
 * Qui c'è solo il calcolo (niente database), così si può provare su giornate passate.
 * A parità di dati il risultato è sempre lo stesso.
 *
 * Sempre rispettati: presenze, esigenze di orario, massimo di atleti per campo, massimo settimanale,
 * campi occupati, allenatori assenti e tutto ciò che è già stato inserito a mano.
 * Se possibile: superficie, minimo per campo, "possibilmente alle…", livello, sesso, età, allenatori adatti.
 */

export type ProposePerson = {
  id: string;
  sex: Profile["sex"];
  birth_date: string | null;
  ranking_fitp: string | null;
  ranking_int: string | null;
  utr: number | null;
  /** ospite senza livello: non si sa con chi abbinarlo */
  unknownLevel?: boolean;
  slots: Partial<Record<Slot, Preferences>>;
  absent?: Slot[];
  weekly?: { max: number; otherDays: number };
};

export type ProposeCoach = { id: string; ages: AgeGroup[]; rankings: RankingCategory[] };

export type ProposeSession = {
  id: number;
  kind: "training" | "blocked";
  court_id: number;
  start: string;
  end: string;
  label: string | null;
  cancelled: boolean;
  athletes: string[];
  coaches: string[];
};

export type ProposeInput = {
  day: string;
  /** solo quelli attivi, nell'ordine della pagina */
  courts: Court[];
  /** fasce con cui creare le sessioni che mancano */
  slots: TimeSlot[];
  sessions: ProposeSession[];
  people: ProposePerson[];
  coaches: ProposeCoach[];
  /** `${idAllenatore}|${fascia}` */
  absentCoaches: Set<string>;
  /** `${idAtleta}|${idAllenatore}` */
  preferredCoaches: Set<string>;
};

/** Sessione da riempire: `id` se esiste già (vuota), null se va creata. */
export type ProposedSession = {
  id: number | null;
  court_id: number;
  start: string;
  end: string;
  athletes: string[];
  /** allenatori da aggiungere a quelli che ci sono già */
  coaches: string[];
};

export type LeftOut = { id: string; slot: Slot; reason: "time" | "weekly" | "room" };
export type Proposal = { sessions: ProposedSession[]; leftOut: LeftOut[] };

/** Atleti per campo quando il campo non ha un massimo. */
const DEFAULT_MAX = 4;
/** A pari classifica, quante posizioni FITP separano il livello femminile da quello maschile. */
const SEX_OFFSET = 4;
const NC_LEVEL = FITP_RANKINGS.length - 1;
/** Da questo livello in giù (3.4) vanno bene anche gruppi di 3 o 4. */
const GROUP_LEVEL = FITP_RANKINGS.indexOf("3.4");

/** Pesi delle scelte: più alto = più importante. */
const W = {
  leftOut: 1000,
  surface: 120,
  belowMin: 60,
  alone: 40,
  askedTime: 25,
  sex: 1,
  age: 0.15,
  /** ogni atleta di livello alto oltre il secondo sullo stesso campo */
  crowdStrong: 9,
  /** campo quasi vuoto con atleti di livello più basso */
  sparseWeak: 3,
  crossLevel: 1,
  lateSlot: 5,
  shortBreak: 1.2,
  longBreak: 0.5,
};

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Livello su una scala sola, 0 = più forte, in posizioni FITP. null se non si può stimare. */
export function levelOf(p: Pick<ProposePerson, "sex" | "ranking_fitp" | "ranking_int" | "utr" | "unknownLevel">): number | null {
  if (p.unknownLevel) return null;
  const offset = p.sex === "F" ? SEX_OFFSET : 0;
  const fitp = p.ranking_fitp ? FITP_RANKINGS.indexOf(p.ranking_fitp) : -1;
  if (fitp >= 0) return fitp + offset;
  // l'UTR è già una scala unica per uomini e donne: 13 vale circa 2.3, 8 circa 3.3
  if (p.utr) return Math.min(NC_LEVEL, Math.max(0, 3 + (13 - p.utr) * 1.7));
  if (p.ranking_int) return 4 + offset;
  return NC_LEVEL;
}

/** Categorie di classifica di un atleta, le stesse che si scelgono per gli allenatori. */
export function rankingCategories(p: Pick<ProposePerson, "ranking_fitp" | "ranking_int">): RankingCategory[] {
  const list: RankingCategory[] = [];
  const fitp = p.ranking_fitp ?? "";
  if (p.ranking_int) list.push(/itf|junior/i.test(p.ranking_int) ? "itf" : "atp-wta");
  if (fitp === "1") list.push("atp-wta");
  else if (fitp && fitp !== "4.NC") list.push(fitp[0] as RankingCategory);
  return list.length ? list : ["nc"];
}

/** Categoria di età nell'anno del giorno indicato. */
export function ageGroup(birth: string, day: string): AgeGroup {
  const age = Number(day.slice(0, 4)) - Number(birth.slice(0, 4));
  for (const limit of [10, 12, 14, 16, 18] as const) if (age <= limit) return `u${limit}`;
  return "over18";
}

/** L'ora di una nota come "Possibilmente alle 11". Le altre note non si interpretano. */
export function askedStart(note: string | null): string | null {
  const m = /(?:possibilmente|preferibilmente)\s+alle\s+(?:ore\s+)?(\d{1,2})(?:[:.](\d{2}))?(?!\d)/i.exec(note ?? "");
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  return `${m[1].padStart(2, "0")}:${m[2] ?? "00"}`;
}

function timeFits(p: Preferences, s: TimeSlot) {
  const from = p.time_from?.slice(0, 5);
  const to = p.time_to?.slice(0, 5);
  if ((p.time_pref === "dopo" || p.time_pref === "tra") && from && s.start < from) return false;
  return !((p.time_pref === "prima" || p.time_pref === "tra") && to && s.end > to);
}

/** Numeri casuali sempre uguali a parità di seme. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Place = ProposedSession & { court: Court; fixedCoaches: string[]; order: number };
type Player = { p: ProposePerson; level: number | null; year: number | null; prefs: Preferences; asked: string | null; allowed: number[] };

export function proposeSchedule(input: ProposeInput): Proposal {
  const courts = new Map(input.courts.map((c) => [c.id, c]));
  const active = input.sessions.filter((s) => !s.cancelled);
  const played = active.filter((s) => s.kind === "training");
  const leftOut: LeftOut[] = [];
  const places: Place[] = [];
  /** sessioni di oggi per atleta, comprese quelle già in orario */
  const today = new Map<string, TimeSlot[]>();
  for (const s of played) for (const a of s.athletes) today.set(a, [...(today.get(a) ?? []), s]);

  for (const slot of SLOTS) {
    const candidates = placesFor(input, slot, courts);
    const players: Player[] = [];
    for (const p of input.people) {
      const prefs = p.slots[slot];
      if (!prefs || p.absent?.includes(slot)) continue;
      const mine = today.get(p.id) ?? [];
      if (mine.some((s) => slotOf(s.start) === slot)) continue;
      if (p.weekly && p.weekly.otherDays + mine.length >= p.weekly.max) {
        leftOut.push({ id: p.id, slot, reason: "weekly" });
        continue;
      }
      const allowed = candidates.flatMap((c, i) => (timeFits(prefs, c) && !mine.some((s) => overlaps(s, c)) ? [i] : []));
      if (!allowed.length) {
        leftOut.push({ id: p.id, slot, reason: candidates.length ? "time" : "room" });
        continue;
      }
      players.push({
        p,
        level: levelOf(p),
        year: p.birth_date ? Number(p.birth_date.slice(0, 4)) : null,
        prefs,
        asked: askedStart(prefs.note),
        allowed,
      });
    }
    const where = arrange(candidates, players, input, slot, today);
    players.forEach((pl, i) => {
      if (where[i] < 0) return leftOut.push({ id: pl.p.id, slot, reason: "room" });
      const place = candidates[where[i]];
      place.athletes.push(pl.p.id);
      today.set(pl.p.id, [...(today.get(pl.p.id) ?? []), place]);
    });
    places.push(...candidates.filter((c) => c.athletes.length));
  }

  assignCoaches(places, input);
  return {
    sessions: places.map(({ id, court_id, start, end, athletes, coaches }) => ({ id, court_id, start, end, athletes, coaches })),
    leftOut,
  };
}

/**
 * Sessioni da riempire in una mezza giornata. Se l'admin ne ha già create di vuote si usano solo quelle
 * (ha già scelto campi e orari), altrimenti le fasce standard dove il campo è libero.
 * Le sessioni vuote con un titolo, come "Scuola Tennis", non si toccano.
 */
function placesFor(input: ProposeInput, slot: Slot, courts: Map<number, Court>): Place[] {
  const empty = input.sessions.filter(
    (s) => s.kind === "training" && !s.cancelled && !s.label && !s.athletes.length && slotOf(s.start) === slot && courts.has(s.court_id),
  );
  const free = empty.length
    ? empty.map((s) => ({ id: s.id as number | null, court_id: s.court_id, start: s.start, end: s.end, fixedCoaches: s.coaches }))
    : input.slots
        .filter((f) => slotOf(f.start) === slot)
        .flatMap((f) =>
          input.courts
            .filter((c) => !input.sessions.some((s) => s.court_id === c.id && overlaps(s, f)))
            .map((c) => ({ id: null, court_id: c.id, start: f.start, end: f.end, fixedCoaches: [] as string[] })),
        );
  const starts = [...new Set(free.map((f) => f.start))].sort();
  return free.map((f) => ({ ...f, athletes: [], coaches: [], court: courts.get(f.court_id)!, order: starts.indexOf(f.start) }));
}

/** Divide gli atleti di una mezza giornata tra le sessioni: per ognuno l'indice del posto, -1 se resta fuori. */
function arrange(places: Place[], players: Player[], input: ProposeInput, slot: Slot, today: Map<string, TimeSlot[]>): number[] {
  const n = players.length;
  if (!n || !places.length) return players.map(() => -1);

  // costi che dipendono solo da atleta e posto
  const own = players.map((pl) => places.map((c) => ownCost(pl, c, today.get(pl.p.id) ?? [])));
  // quanto stanno male insieme due atleti
  const pair = players.map((a) => players.map((b) => pairCost(a, b)));
  // allenatori liberi a ogni ora: uno può seguire al massimo due campi, ma meglio uno per campo
  const coaches = places.map(
    (c) =>
      input.coaches.filter(
        (k) =>
          !input.absentCoaches.has(`${k.id}|${slot}`) &&
          !input.sessions.some((s) => !s.cancelled && s.coaches.includes(k.id) && s.id !== c.id && overlaps(s, c)),
      ).length,
  );
  const overlapping = places.map((c) => places.flatMap((o, j) => (overlaps(c, o) ? [j] : [])));

  const groups: number[][] = places.map(() => []);
  const where = players.map(() => -1);
  const groupCost = (k: number, g: number[]) => {
    if (!g.length) return 0;
    const { court } = places[k];
    const max = court.max_athletes ?? DEFAULT_MAX;
    if (g.length > max) return Infinity;
    let cost = 0;
    let level = 0;
    for (let i = 0; i < g.length; i++) {
      cost += own[g[i]][k];
      level += players[g[i]].level ?? GROUP_LEVEL;
      for (let j = 0; j < i; j++) cost += (pair[g[i]][g[j]] * 2) / g.length;
    }
    level /= g.length;
    if (court.min_athletes !== null && g.length < court.min_athletes) cost += W.belowMin * (court.min_athletes - g.length);
    if (g.length === 1 && max > 1) cost += W.alone;
    const strong = Math.min(1, Math.max(0, (GROUP_LEVEL + 1 - level) / 3));
    if (g.length > 2) cost += W.crowdStrong * strong * (g.length - 2) ** 2;
    if (g.length === 2) cost += W.sparseWeak * (1 - strong) * 2;
    return cost;
  };
  const coachCost = (k: number) => {
    // campi aperti insieme a questo rispetto agli allenatori liberi
    const open = overlapping[k].filter((j) => groups[j].length).length;
    if (!groups[k].length || open <= coaches[k]) return 0;
    return open > coaches[k] * 2 ? 30 : 1.5;
  };
  const around = (ks: number[]) => {
    const set = new Set(ks.flatMap((k) => (k < 0 ? [] : overlapping[k])));
    let cost = 0;
    for (const k of set) cost += coachCost(k);
    for (const k of new Set(ks)) if (k >= 0) cost += groupCost(k, groups[k]);
    return cost;
  };
  const put = (i: number, k: number) => {
    const from = where[i];
    if (from >= 0) groups[from].splice(groups[from].indexOf(i), 1);
    if (k >= 0) groups[k].push(i);
    where[i] = k;
  };

  const rnd = random(n * 7919 + places.length);
  let total = n * W.leftOut; // si parte con tutti fuori
  let best = { total, where: [...where] };
  const keep = (delta: number) => {
    total += delta;
    if (total < best.total - 1e-9) best = { total, where: [...where] };
  };
  // ricerca con raffreddamento: prova spostamenti e scambi, accettando all'inizio anche qualche peggioramento
  const steps = 40_000 + n * 3_000;
  for (let round = 0; round < 2; round++) {
    for (let step = 0; step < steps; step++) {
      const temp = 12 * (0.02 / 12) ** (step / steps);
      const i = Math.floor(rnd() * n);
      const from = where[i];
      if (from >= 0 && rnd() < 0.15) {
        // sposta un gruppo intero, scambiandolo con chi c'è nell'altro posto
        const k = players[i].allowed[Math.floor(rnd() * players[i].allowed.length)];
        const [mine, theirs] = [[...groups[from]], [...groups[k]]];
        if (k === from || !mine.every((x) => players[x].allowed.includes(k)) || !theirs.every((x) => players[x].allowed.includes(from))) continue;
        const before = around([from, k]);
        for (const x of mine) put(x, k);
        for (const x of theirs) put(x, from);
        const delta = around([from, k]) - before;
        if (delta <= 0 || rnd() < Math.exp(-delta / temp)) keep(delta);
        else {
          for (const x of mine) put(x, from);
          for (const x of theirs) put(x, k);
        }
        continue;
      }
      const swap = rnd() < 0.5;
      const j = swap ? Math.floor(rnd() * n) : -1;
      const to = swap ? where[j] : players[i].allowed[Math.floor(rnd() * players[i].allowed.length)];
      if (to === from || (swap && (i === j || (to >= 0 && !players[i].allowed.includes(to)) || (from >= 0 && !players[j].allowed.includes(from))))) continue;
      const out = (from < 0 ? W.leftOut : 0) + (swap && to < 0 ? W.leftOut : 0);
      const before = around([from, to]) + out;
      put(i, to);
      if (swap) put(j, from);
      const outAfter = (to < 0 ? W.leftOut : 0) + (swap && from < 0 ? W.leftOut : 0);
      const delta = around([from, to]) + outAfter - before;
      if (delta <= 0 || rnd() < Math.exp(-delta / temp)) {
        keep(delta);
      } else {
        put(i, from);
        if (swap) put(j, to);
      }
    }
  }
  return best.where;
}

function ownCost(pl: Player, c: Place, mine: TimeSlot[]) {
  let cost = 0;
  if (pl.prefs.surface !== "indifferente" && pl.prefs.surface !== c.court.surface) cost += W.surface;
  if (pl.asked && pl.asked !== c.start) cost += W.askedTime;
  // le fasce dopo le prime due servono quando i campi non bastano, e prima per i livelli più bassi
  const late = Math.max(0, c.order - 1);
  if (late) cost += late ** 2 * W.lateSlot * (1.3 - (pl.level ?? GROUP_LEVEL) / NC_LEVEL);
  // pausa tra mattina e pomeriggio
  for (const s of mine) {
    const gap = Math.max(minutes(c.start) - minutes(s.end), minutes(s.start) - minutes(c.end));
    if (gap < 120) cost += W.shortBreak;
    else if (gap > 210) cost += W.longBreak;
  }
  return cost;
}

function pairCost(a: Player, b: Player) {
  let cost = a.level === null || b.level === null ? 2 : W.crossLevel * Math.abs(a.level - b.level) ** 1.5;
  if (a.p.sex && b.p.sex && a.p.sex !== b.p.sex) cost += W.sex;
  if (a.year && b.year) cost += W.age * Math.abs(a.year - b.year);
  return cost;
}

/** Un allenatore per sessione, tra quelli liberi: adatto ad atleti e livello, con il lavoro diviso tra tutti. */
function assignCoaches(places: Place[], input: ProposeInput) {
  const order = new Map(input.courts.map((c, i) => [c.id, i]));
  const people = new Map(input.people.map((p) => [p.id, p]));
  const todo = places.filter((c) => !c.fixedCoaches.length);
  /** impegni che la bozza non può cambiare */
  const fixed = input.sessions.filter((s) => !s.cancelled && s.coaches.length);

  const options = todo.map((c) =>
    input.coaches.flatMap((k, i) =>
      input.absentCoaches.has(`${k.id}|${slotOf(c.start)}`) || fixed.some((f) => f.coaches.includes(k.id) && overlaps(f, c)) ? [] : [i],
    ),
  );
  const fit = todo.map((c) => input.coaches.map((k) => coachFit(k, c.athletes.flatMap((a) => people.get(a) ?? []), input)));
  /** due campi insieme: solo vicini, con la stessa superficie e la stessa ora */
  const together = (a: Place, b: Place) =>
    !overlaps(a, b)
      ? 0
      : a.start === b.start && a.end === b.end && a.court.surface === b.court.surface && Math.abs(order.get(a.court_id)! - order.get(b.court_id)!) === 1
        ? 4
        : 200;

  const choice = todo.map(() => -1);
  const fixedLoad = input.coaches.map((k) => fixed.filter((f) => f.coaches.includes(k.id)).length);
  const cost = (i: number, k: number) => {
    if (k < 0) return 300;
    let c = fit[i][k];
    let load = fixedLoad[k];
    let same = 0;
    for (let j = 0; j < todo.length; j++) {
      if (j === i || choice[j] !== k) continue;
      load++;
      const t = together(todo[i], todo[j]);
      if (t) same++;
      c += t;
    }
    if (same > 1) c += 200;
    return c + load * 0.5;
  };
  const rnd = random(todo.length * 104729 + input.coaches.length);
  const evaluate = () => todo.reduce((sum, _, i) => sum + cost(i, choice[i]), 0);
  let best = { total: Infinity, choice: [...choice] };
  for (let round = 0; round < 12; round++) {
    todo.forEach((_, i) => (choice[i] = options[i].length ? options[i][Math.floor(rnd() * options[i].length)] : -1));
    for (let step = 0; step < 6_000; step++) {
      const temp = 6 * (0.02 / 6) ** (step / 6_000);
      const i = Math.floor(rnd() * todo.length);
      if (!todo.length || !options[i].length) continue;
      const old = choice[i];
      // scambio con un'altra sessione oppure allenatore nuovo
      const j = rnd() < 0.5 ? Math.floor(rnd() * todo.length) : i;
      if (j !== i) {
        if (choice[j] === old || !options[i].includes(choice[j]) || !options[j].includes(old)) continue;
        const before = cost(i, old) + cost(j, choice[j]);
        [choice[i], choice[j]] = [choice[j], old];
        const delta = cost(i, choice[i]) + cost(j, choice[j]) - before;
        if (delta > 0 && rnd() >= Math.exp(-delta / temp)) [choice[i], choice[j]] = [old, choice[i]];
      } else {
        const next = options[i][Math.floor(rnd() * options[i].length)];
        const delta = cost(i, next) - cost(i, old);
        if (delta <= 0 || rnd() < Math.exp(-delta / temp)) choice[i] = next;
      }
    }
    const total = evaluate();
    if (total < best.total) best = { total, choice: [...choice] };
  }
  todo.forEach((c, i) => {
    const k = best.choice[i];
    if (k >= 0 && canTake(i, best.choice)) c.coaches = [input.coaches[k].id];
  });

  /** mai un allenatore su due campi lontani o su più di due: meglio lasciare il posto vuoto e segnalarlo */
  function canTake(i: number, all: number[]) {
    const others = todo.filter((o, j) => j < i && all[j] === all[i] && o.coaches.length && overlaps(o, todo[i]));
    return others.length === 0 || (others.length === 1 && together(others[0], todo[i]) < 200);
  }
}

/** 0 = adatto; cresce con gli atleti fuori dalle età e classifiche scelte per quell'allenatore. */
function coachFit(k: ProposeCoach, group: ProposePerson[], input: ProposeInput) {
  if (!group.length) return 0;
  let cost = 0;
  for (const p of group) {
    if (!p.unknownLevel && k.rankings.length && !rankingCategories(p).some((r) => k.rankings.includes(r))) cost += 10;
    if (p.birth_date && k.ages.length && !k.ages.includes(ageGroup(p.birth_date, input.day))) cost += 6;
    if (input.preferredCoaches.has(`${p.id}|${k.id}`)) cost -= 6;
  }
  return cost / group.length;
}
