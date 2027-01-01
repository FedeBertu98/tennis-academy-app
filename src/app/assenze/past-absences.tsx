import { absenceDays, groupAbsences, loadCoachAbsences, periodText } from "@/lib/coach-absences";
import { addDays } from "@/lib/dates";
import { LOCALE, translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { pastTrainingDays } from "@/lib/training-days";
import { ROLE_LABEL, type Role } from "@/lib/types";
import { EditPastAbsence } from "./edit-past-absence";
import { TournamentTag } from "./tournament-tag";

/** Per chi gestisce le assenze: le assenze passate di ogni persona dello staff, anche se ora è disattivata. */
export async function PastAbsences({
  people,
  today,
  canEdit,
}: {
  people: { id: string; name: string; role: Role }[];
  today: string;
  /** solo gli admin correggono il passato */
  canEdit: boolean;
}) {
  const [lang, supabase] = await Promise.all([getLang(), createClient()]);
  const t = translator(lang);
  const [rows, isTraining] = await Promise.all([loadCoachAbsences(supabase, "past", today), pastTrainingDays(supabase)]);
  // dalla più recente
  const periods = groupAbsences(rows ?? [])
    .reverse()
    .map((p) => ({ ...p, days: absenceDays(p, isTraining) }));
  const number = (n: number) => n.toLocaleString(LOCALE[lang]);
  const daysText = (n: number) => (n === 1 ? t("1 giorno") : t("{n} giorni", { n: number(n) }));
  const total = (list: typeof periods) => list.reduce((sum, p) => sum + p.days, 0);
  const groups = people
    .map((person) => {
      const own = periods.filter((p) => p.coach_id === person.id);
      return { person, periods: own, tournament: total(own.filter((p) => p.tournament)), other: total(own.filter((p) => !p.tournament)) };
    })
    .filter((g) => g.periods.length > 0);

  return (
    <section className="card text-sm">
      <h2 className="font-semibold">{t("Assenze passate")}</h2>
      {groups.length > 0 && (
        <p className="text-xs text-stone-600">
          {t("Contano solo i giorni di allenamento. Una mattina o un pomeriggio valgono mezza giornata. I tornei sono contati a parte, weekend compresi.")}
        </p>
      )}
      {!rows ? (
        <p className="mt-1 text-red-700">{t("Non riesco a caricare le assenze passate, riprova.")}</p>
      ) : groups.length === 0 ? (
        <p className="mt-1 text-stone-600">{t("Nessuna assenza passata.")}</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {groups.map(({ person, periods, tournament, other }) => (
            <li key={person.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 break-words">
                    <strong>{person.name}</strong>
                    {person.role === "trainer" && <span className="ml-1 text-xs text-stone-500">{t(ROLE_LABEL.trainer)}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-stone-600">
                    <span className="text-right">
                      <span className="block">{daysText(other)}</span>
                      {tournament > 0 && (
                        <span className="block text-gold-700">
                          {tournament === 1 ? t("+ 1 giorno per torneo") : t("+ {n} giorni per torneo", { n: number(tournament) })}
                        </span>
                      )}
                    </span>
                    <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <ul className="mb-3 space-y-2 border-l-2 border-gold-500 pl-3">
                  {periods.map(({ days, ...p }) => {
                    const when = periodText(p, t, lang, true);
                    const text = (
                      <>
                        {when} <span className="text-stone-500">· {daysText(days)}</span>
                        {p.tournament && <TournamentTag t={t} />}
                        <div className="text-stone-600">{p.reason}</div>
                      </>
                    );
                    return (
                      <li key={`${p.from}${p.slots}${p.reason}${p.tournament}`} className="break-words">
                        {canEdit ? <EditPastAbsence period={p} label={when} max={addDays(today, -1)}>{text}</EditPastAbsence> : text}
                      </li>
                    );
                  })}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
