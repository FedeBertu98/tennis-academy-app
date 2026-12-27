import { formatDay } from "./dates";
import type { Lang, Translate } from "./i18n";
import type { PublishedSession } from "./types";

/** Limite uguale al controllo nel database (migration 31). */
export const CANCEL_MESSAGE_MAX = 200;

/** Allenamenti di ogni atleta e allenatore, per avvisare ciascuno solo dei suoi. */
export function sessionsByPerson(sessions: PublishedSession[]) {
  const people = new Map<string, { name: string; sessions: PublishedSession[] }>();
  for (const s of sessions)
    for (const p of new Map([...s.athletes, ...s.coaches].map((p) => [p.id, p])).values()) {
      const entry = people.get(p.id) ?? { name: p.name, sessions: [] };
      entry.sessions.push(s);
      people.set(p.id, entry);
    }
  return people;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Notifica per chi è negli allenamenti annullati o ripristinati. */
export function rainNotice(day: string, own: PublishedSession[], cancelled: boolean, message: string | null, t: Translate, lang: Lang) {
  const one = own.length === 1;
  const where = [...own]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((s) => `${s.start}–${s.end} ${s.court.name}`)
    .join(", ");
  const vars = { day: capital(formatDay(day, lang)), where };
  return cancelled
    ? {
        title: `🌧️ ${t(one ? "Allenamento annullato" : "Allenamenti annullati")}`,
        body: t(one ? "{day}, {where}: annullato per pioggia." : "{day}, {where}: annullati per pioggia.", vars) + (message ? ` ${message}` : ""),
        url: `/orario?giorno=${day}`,
      }
    : {
        title: `☀️ ${t(one ? "Allenamento confermato" : "Allenamenti confermati")}`,
        body: t("{day}, {where}: si gioca, come da orario.", vars),
        url: `/orario?giorno=${day}`,
      };
}

/** Notifica per i preparatori: non sono nelle sessioni, basta il riassunto. */
export function rainSummary(day: string, n: number, cancelled: boolean, t: Translate, lang: Lang) {
  const vars = { day: capital(formatDay(day, lang)), n };
  return {
    title: cancelled ? `🌧️ ${t("Allenamenti annullati")}` : `☀️ ${t("Allenamenti confermati")}`,
    body: t(
      cancelled
        ? "{day}: allenamenti annullati per pioggia: {n}. Tocca per vedere l'orario."
        : "{day}: allenamenti ripristinati: {n}. Tocca per vedere l'orario.",
      vars,
    ),
    url: `/orario?giorno=${day}`,
  };
}
