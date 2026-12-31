import type { ReactNode } from "react";
import Link from "next/link";
import type { Key, Translate } from "@/lib/i18n";
import { PERIODS, type Period } from "@/lib/stats";

export function PeriodPicker({ period, path, today, t }: { period: Period; path: string; today: string; t: Translate }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 text-sm">
        {PERIODS.map((p) => (
          <Link
            key={p.id}
            href={`${path}?periodo=${p.id}`}
            aria-current={period.id === p.id ? "true" : undefined}
            className={`rounded-full border px-3 py-1 ${period.id === p.id ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white"}`}
          >
            {t(p.label)}
          </Link>
        ))}
      </div>
      <form key={period.query} action={path} className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-1">
          {t("Dal")}
          <input type="date" name="dal" required max={today} defaultValue={period.id === "tutto" ? "" : period.from} className="input w-auto px-2 py-1" />
        </label>
        <label className="flex items-center gap-1">
          {t("Al")}
          <input type="date" name="al" required max={today} defaultValue={period.to} className="input w-auto px-2 py-1" />
        </label>
        <button className="btn-secondary py-1">{t("Vai")}</button>
      </form>
    </div>
  );
}

/** Oro per il tennis, nero per la preparazione, in tutta la pagina. */
export type Sport = "tennis" | "fitness";
const SPORT: Record<Sport, { label: Key; bar: string; hover: string }> = {
  tennis: { label: "Tennis", bar: "bg-gold-600", hover: "group-hover:bg-gold-700 group-focus:bg-gold-700" },
  fitness: { label: "Preparazione fisica", bar: "bg-brand-600", hover: "group-hover:bg-brand-900 group-focus:bg-brand-900" },
};

export function SportName({ sport, t }: { sport: Sport; t: Translate }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 shrink-0 rounded-sm ${SPORT[sport].bar}`} aria-hidden />
      {t(SPORT[sport].label)}
    </span>
  );
}

/** Tennis e preparazione uno accanto all'altro; sul telefono uno sotto l'altro. */
export function Pair({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:auto-cols-fr sm:grid-flow-col">{children}</div>;
}

/** I numeri principali di tennis o preparazione. Da soli occupano tutta la larghezza. */
export function TileGroup({ sport, note, alone, t, children }: { sport: Sport; note?: string; alone?: boolean; t: Translate; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="font-semibold"><SportName sport={sport} t={t} /></h2>
      {note && <p className="text-sm text-stone-600">{note}</p>}
      <div className={`grid flex-1 grid-cols-2 gap-3 ${alone ? "sm:grid-cols-4" : ""}`}>{children}</div>
    </section>
  );
}

export function ChartCard({ sport, title, t, children }: { sport: Sport; title: string; t: Translate; children: ReactNode }) {
  return (
    <section className="card min-w-0">
      <p className="text-xs text-stone-600"><SportName sport={sport} t={t} /></p>
      <h2 className="mb-4 mt-1 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card">
      <div className="text-sm text-stone-600">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-brand-900">{value}</div>
      {note && <div className="mt-1 text-xs text-stone-500">{note}</div>}
    </div>
  );
}

/** Che cosa viene contato: in campo l'app non registra chi si è allenato davvero, in preparazione sì. */
export function Explanation({ fitness, t }: { fitness: boolean; t: Translate }) {
  return (
    <div className="card space-y-1 text-sm text-stone-700">
      <h2 className="font-semibold">{t("Che cosa viene contato")}</h2>
      <p>
        <strong>{t("Presenza")}</strong>: {t("l'atleta risulta tra i disponibili di quel giorno, mattina o pomeriggio.")}
      </p>
      <p>
        <strong>{t("In orario")}</strong>: {t("l'atleta è inserito in un allenamento dell'orario pubblicato.")}
      </p>
      <p>
        <strong>{t("Giorno di allenamento")}</strong>: {t("un giorno con almeno un atleta disponibile o in orario. Per ogni atleta si contano solo quelli da quando è iscritto.")}
      </p>
      <p>{t("L'app non registra chi si è poi presentato in campo: chi segna la presenza e non viene risulta comunque presente.")}</p>
      {fitness && (
        <>
          <p>
            <strong>{t("Preparazione fisica")}</strong>: {t("chi si è presentato davvero, segnato dal preparatore. Mattina e pomeriggio dello stesso giorno contano come due presenze; le sessioni negative non contano e sono indicate a parte.")}
          </p>
          <p>{t("Tennis e preparazione non si sommano: il primo conta chi ha dato la disponibilità, la seconda chi è venuto.")}</p>
        </>
      )}
    </div>
  );
}

export type Column = { key: string; label: string; title: string; value: number; text: string };

/** Grafico a colonne con una sola serie, con `max` in comune tra due grafici da confrontare; il valore compare toccando o passando sulla colonna. */
export function Columns({ items, label, max, sport = "tennis" }: { items: Column[]; label: string; max: number; sport?: Sport }) {
  const top = niceMax(max);
  // sul cellulare ci stanno circa 6 etichette
  const every = Math.ceil(items.length / 6);
  return (
    <div className="flex gap-2 text-xs text-stone-500" role="group" aria-label={label}>
      <div className="flex h-40 flex-col justify-between text-right tabular-nums" aria-hidden>
        <span className="-translate-y-1/2">{top}</span>
        <span>{top / 2}</span>
        <span className="translate-y-1/2">0</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-40 border-b border-stone-300">
          <div className="absolute inset-x-0 top-0 border-t border-stone-200" />
          <div className="absolute inset-x-0 top-1/2 border-t border-stone-200" />
          <ul className="absolute inset-0 flex">
            {items.map((i, n) => (
              <li
                key={i.key}
                tabIndex={0}
                aria-label={`${i.title}: ${i.text}`}
                className="group relative flex h-full flex-1 items-end justify-center px-px outline-none"
              >
                <div
                  className={`w-full max-w-6 rounded-t ${SPORT[sport].bar} ${SPORT[sport].hover}`}
                  style={{ height: `${(i.value / top) * 100}%` }}
                />
                <div
                  className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-brand-900 px-2 py-1 text-white group-hover:block group-focus:block ${
                    n < items.length / 3 ? "left-0" : n >= (items.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  <strong>{i.text}</strong>
                  <div>{i.title}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-1 flex" aria-hidden>
          {items.map((i, n) => (
            <div key={i.key} className="relative h-4 flex-1">
              {n % every === 0 && (
                <span className={`absolute whitespace-nowrap ${items.length > 6 && n === 0 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>
                  {i.label}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Massimo dell'asse: pari, così anche la metà è un numero intero. */
function niceMax(max: number) {
  const step = [2, 4, 10, 20, 40, 60, 80, 100].find((s) => s >= max);
  return step ?? Math.ceil(max / 50) * 50;
}

type Bar = { key: string; label: string; value: number; max: number; text: string };

/** `wide` = etichette lunghe, come i tipi di allenamento. */
export function Bars({ items, sport = "tennis", wide }: { items: Bar[]; sport?: Sport; wide?: boolean }) {
  return (
    <ul className="space-y-2 text-sm">
      {items.map((i) => (
        <li key={i.key} className="flex items-center gap-2">
          <span className={`shrink-0 ${wide ? "w-32 break-words sm:w-48" : "w-24 capitalize"}`}>{i.label}</span>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={`h-3 rounded-r ${SPORT[sport].bar}`}
              style={{ width: `${i.max ? (i.value / i.max) * 80 : 0}%` }}
              aria-hidden
            />
            <span className="shrink-0 tabular-nums text-stone-700">{i.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TypesCard({ types, t }: { types: { name: string; count: number }[]; t: Translate }) {
  return (
    <ChartCard sport="fitness" title={t("Presenze per tipo di allenamento")} t={t}>
      <Bars
        items={types.map(({ name, count }) => ({ key: name, label: name, value: count, max: types[0].count, text: String(count) }))}
        sport="fitness"
        wide
      />
      <p className="mt-3 text-xs text-stone-600">{t("Chi ha svolto più tipi nello stesso allenamento conta in ognuno.")}</p>
    </ChartCard>
  );
}

const MISSING: Record<"stats" | "fitness" | "partners", Key> = {
  stats: "Per attivare le statistiche esegui in Supabase il file 11-statistiche.sql.",
  fitness: "Per vedere qui la preparazione esegui in Supabase il file 41-statistiche-preparazione.sql.",
  partners: "Per vedere qui i compagni di campo esegui in Supabase il file 42-partner-allenamento.sql.",
};

/** `file` = quale migration manca, se la funzione non c'è ancora nel database. */
export function StatsError({ error, file = "stats", t }: { error: { code?: string; message: string }; file?: keyof typeof MISSING; t: Translate }) {
  return (
    <p className="card text-sm text-red-700">
      {error.code === "PGRST202" ? t(MISSING[file]) : t("Errore nel caricamento: {error}", { error: error.message })}
    </p>
  );
}
