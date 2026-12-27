import { groupAbsences, loadCoachAbsences, periodText } from "@/lib/coach-absences";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL, type Role } from "@/lib/types";

/** Per l'admin: le assenze passate di ogni persona dello staff, anche se ora è disattivata. */
export async function PastAbsences({ people, today }: { people: { id: string; name: string; role: Role }[]; today: string }) {
  const [lang, supabase] = await Promise.all([getLang(), createClient()]);
  const t = translator(lang);
  const rows = await loadCoachAbsences(supabase, "past", today);
  // dalla più recente
  const periods = groupAbsences(rows ?? []).reverse();
  const groups = people
    .map((person) => ({ person, periods: periods.filter((p) => p.coach_id === person.id) }))
    .filter((g) => g.periods.length > 0);

  return (
    <section className="card text-sm">
      <h2 className="font-semibold">{t("Assenze passate")}</h2>
      {!rows ? (
        <p className="mt-1 text-red-700">{t("Non riesco a caricare le assenze passate, riprova.")}</p>
      ) : groups.length === 0 ? (
        <p className="mt-1 text-stone-600">{t("Nessuna assenza passata.")}</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {groups.map(({ person, periods }) => (
            <li key={person.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 break-words">
                    <strong>{person.name}</strong>
                    {person.role === "trainer" && <span className="ml-1 text-xs text-stone-500">{t(ROLE_LABEL.trainer)}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-stone-600">
                    {periods.length === 1 ? t("1 assenza") : t("{n} assenze", { n: periods.length })}
                    <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <ul className="mb-3 space-y-2 border-l-2 border-gold-500 pl-3">
                  {periods.map((p) => (
                    <li key={`${p.from}${p.slots}${p.reason}`} className="break-words">
                      {periodText(p, t, lang, true)}
                      <div className="text-stone-600">{p.reason}</div>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
