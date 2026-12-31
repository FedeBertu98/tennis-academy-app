import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Loading } from "@/components/lang";
import { addDays, formatDay, todayISO } from "@/lib/dates";
import { counted, countTypes, type FitnessAthlete } from "@/lib/fitness";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { AthletesMonth } from "./athletes-month";

export default function RiepilogoPage({ searchParams }: PageProps<"/preparazione/riepilogo">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

/** Riepilogo di un mese: quante volte è venuto ogni atleta e che allenamenti ha svolto. */
async function Content({ searchParams }: Pick<PageProps<"/preparazione/riepilogo">, "searchParams">) {
  await requireRole("trainer", "admin");
  const [lang, sp] = await Promise.all([getLang(), searchParams]);
  const t = translator(lang);
  const current = todayISO().slice(0, 7);
  const month = typeof sp.mese === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.mese) && sp.mese <= current ? sp.mese : current;
  const first = `${month}-01`;
  const href = (day: string) => `/preparazione/riepilogo?mese=${day.slice(0, 7)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fitness_month", { p_month: first });
  if (error)
    return (
      <p className="card text-sm">
        {error.code === "PGRST202"
          ? t("Riepilogo non ancora attivo: esegui 15-riepilogo-preparazione.sql in Supabase.")
          : t("Errore nel caricamento: {error}", { error: error.message })}
      </p>
    );

  const athletes = (data ?? []) as FitnessAthlete[];
  const sessions = athletes.flatMap((a) => a.sessions);
  const came = athletes.filter((a) => a.sessions.length > 0);
  const valid = counted(sessions).length;
  const types = countTypes(sessions);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/preparazione" className="text-sm text-brand-800 underline">← {t("Segna i presenti")}</Link>
      <div className="flex items-center justify-between gap-2">
        <Link href={href(addDays(first, -1))} className="btn-secondary" aria-label={t("Mese precedente")}>←</Link>
        <div className="text-center">
          <h1 className="text-xl font-semibold">{t("Riepilogo preparazione")}</h1>
          <p className="text-sm capitalize text-stone-600">
            {formatDay(first, lang, { weekday: undefined, day: undefined, year: "numeric" })}
          </p>
        </div>
        {month < current ? (
          <Link href={href(addDays(first, 31))} className="btn-secondary" aria-label={t("Mese successivo")}>→</Link>
        ) : (
          <span className="btn-secondary opacity-30" aria-hidden>→</span>
        )}
      </div>

      {came.length === 0 ? (
        <p className="card text-sm text-stone-600">{t("Nessuna presenza registrata in questo mese.")}</p>
      ) : (
        <section className="card">
          <p className="text-sm">
            {t("Atleti venuti almeno una volta: {n}. Presenze in tutto: {tot}.", { n: came.length, tot: valid })}
          </p>
          {valid < sessions.length && (
            <p className="mt-1 text-sm text-stone-600">
              {t("Sessioni negative, non contate: {n}.", { n: sessions.length - valid })}
            </p>
          )}
          {types.length > 0 && (
            <>
              <h2 className="mb-2 mt-4 font-semibold">{t("Presenze per tipo di allenamento")}</h2>
              <ul className="space-y-2 text-sm">
                {types.map(({ name, count }) => (
                  <li key={name} className="flex items-center gap-2">
                    <span className="w-32 shrink-0 break-words sm:w-48">{name}</span>
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="h-3 rounded-r bg-gold-600" style={{ width: `${(count / types[0].count) * 80}%` }} aria-hidden />
                      <span className="tabular-nums text-stone-700">{count}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-stone-600">
                {t("Mattina e pomeriggio dello stesso giorno contano come due presenze. Chi ha svolto più tipi nello stesso allenamento conta in ognuno.")}
              </p>
            </>
          )}
        </section>
      )}

      <AthletesMonth key={month} athletes={athletes} />
    </div>
  );
}
