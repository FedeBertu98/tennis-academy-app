import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { Loading } from "@/components/lang";
import { PushToggle } from "@/components/push-toggle";
import { groupAbsences, periodText, type CoachAbsence } from "@/lib/coach-absences";
import { isISODate, todayISO } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { inactiveIds } from "@/lib/inactive";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL, type Role } from "@/lib/types";
import { CoachAbsenceForm } from "./absence-form";
import { RemoveAbsence } from "./remove-button";

export default function AssenzePage({ searchParams }: PageProps<"/assenze">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

/** Allenatori e preparatori segnano le proprie assenze; l'admin vede e segna quelle di tutti. */
async function Content({ searchParams }: Pick<PageProps<"/assenze">, "searchParams">) {
  const [me, lang, sp] = await Promise.all([requireRole("coach", "trainer", "admin"), getLang(), searchParams]);
  const t = translator(lang);
  const isAdmin = me.role === "admin";
  const today = todayISO();
  const supabase = await createClient();

  // più periodi lunghi possono superare le 1000 righe che Supabase restituisce al massimo
  const rows: CoachAbsence[] = [];
  let failed = false;
  for (let page = 0; ; page++) {
    let query = supabase.from("coach_absences").select("coach_id, day, slot, reason").gte("day", today);
    if (!isAdmin) query = query.eq("coach_id", me.id);
    const { data, error } = await query
      .order("day")
      .order("id")
      .range(page * 1000, page * 1000 + 999)
      .returns<CoachAbsence[]>();
    failed = Boolean(error);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  if (failed)
    return <p className="card text-sm">{t("Sezione non ancora attiva: esegui 13-assenze-allenatori.sql in Supabase.")}</p>;

  const [{ data: staff }, off] = isAdmin
    ? await Promise.all([
        supabase.from("profiles").select("id, first_name, last_name, role").in("role", ["coach", "trainer", "admin"]).order("last_name"),
        inactiveIds(supabase),
      ])
    : [{ data: [] }, new Set<string>()];
  const people = (staff ?? []).map((c) => ({ id: c.id as string, name: `${c.last_name} ${c.first_name}`.trim(), role: c.role as Role }));
  const names = new Map(people.map((c) => [c.id, c]));
  const periods = groupAbsences(rows).filter((p) => !isAdmin || (names.has(p.coach_id) && !off.has(p.coach_id)));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t(isAdmin ? "Assenze dello staff" : "Le tue assenze")}</h1>
        <p className="text-sm text-stone-600">
          {t(
            isAdmin
              ? "Chi non ha segnato un'assenza è considerato disponibile. Quando un allenatore o un preparatore fisico ne segna una ricevi una notifica."
              : "Sei considerato disponibile, salvo i giorni che segni qui. Gli amministratori ricevono una notifica.",
          )}
        </p>
      </div>
      {isAdmin && <PushToggle hideWhenOn prompt="Ricevi una notifica quando un allenatore o un preparatore fisico segna un'assenza" />}
      <CoachAbsenceForm
        people={isAdmin ? people.filter((c) => !off.has(c.id)) : undefined}
        today={today}
        initialDay={isISODate(sp.giorno) && sp.giorno >= today ? sp.giorno : today}
      />
      <section className="card text-sm">
        <h2 className="font-semibold">{t("Prossime assenze")}</h2>
        {periods.length === 0 ? (
          <p className="mt-1 text-stone-600">{t("Nessuna assenza segnata.")}</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {periods.map((p) => {
              const when = periodText(p, t, lang);
              return (
                <li key={`${p.coach_id}${p.from}${p.slots}${p.reason}`} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0 break-words">
                    {isAdmin && (
                      <span className="block">
                        <strong>{names.get(p.coach_id)?.name}</strong>
                        {names.get(p.coach_id)?.role === "trainer" && (
                          <span className="ml-1 text-xs text-stone-500">{t(ROLE_LABEL.trainer)}</span>
                        )}
                      </span>
                    )}
                    <span className={isAdmin ? "" : "font-medium"}>{when}</span>
                    <div className="text-stone-600">{p.reason}</div>
                  </div>
                  <RemoveAbsence period={p} label={when} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
