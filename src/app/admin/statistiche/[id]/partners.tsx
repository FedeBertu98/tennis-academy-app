import type { ReactNode } from "react";
import Link from "next/link";
import { formatDay } from "@/lib/dates";
import type { Lang, Translate } from "@/lib/i18n";

type Row = { id: string; name: string; ranking: string };

/** Oltre questo numero il resto dell'elenco si apre toccando "Mostra tutti". */
const VISIBLE = 8;

export function PartnersCard({ rows, query, lang, t }: { rows: (Row & { sessions: number; lastDay: string })[]; query: string; lang: Lang; t: Translate }) {
  return (
    <section className="card">
      <h2 className="font-semibold">{t("Con chi si è allenato")}</h2>
      <p className="mb-2 text-xs text-stone-600">
        {t("Gli atleti nello stesso allenamento, in questo periodo. Se in campo sono in quattro risultano tutti compagni tra loro.")}
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-stone-500">{t("Nessun compagno di campo in questo periodo.")}</p>
      ) : (
        <People
          rows={rows}
          query={query}
          t={t}
          detail={(r) => (
            <span className="shrink-0 text-right">
              <span className="font-semibold">{r.sessions === 1 ? t("1 volta") : t("{n} volte", { n: r.sessions })}</span>
              <span className="block text-xs text-stone-500">
                {t("ultima: {day}", { day: formatDay(r.lastDay, lang, { weekday: undefined, month: "short", year: "numeric" }) })}
              </span>
            </span>
          )}
        />
      )}
    </section>
  );
}

export function NeverTogether({ rows, query, t }: { rows: Row[]; query: string; t: Translate }) {
  return (
    <section className="card">
      <h2 className="font-semibold">{t("Livello simile, mai insieme")}</h2>
      <p className="mb-2 text-xs text-stone-600">
        {t("Atleti di livello simile, dello stesso sesso, con cui non è mai stato in campo: qui il periodo scelto non conta. Prima i più vicini di classifica.")}
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-stone-500">{t("Nessuno: ha già giocato con tutti quelli di livello simile, oppure non ce ne sono.")}</p>
      ) : (
        <People rows={rows} query={query} t={t} />
      )}
    </section>
  );
}

function People<R extends Row>({ rows, query, detail, t }: { rows: R[]; query: string; detail?: (row: R) => ReactNode; t: Translate }) {
  const list = (part: R[]) => (
    <ul className="divide-y divide-stone-100 text-sm">
      {part.map((r) => (
        <li key={r.id}>
          <Link href={`/admin/statistiche/${r.id}?${query}`} className="flex items-center justify-between gap-3 py-2 hover:bg-stone-50">
            <span className="min-w-0">
              <span className="block break-words font-medium">{r.name}</span>
              <span className="block text-xs text-stone-500">{r.ranking}</span>
            </span>
            {detail?.(r)}
          </Link>
        </li>
      ))}
    </ul>
  );
  if (rows.length <= VISIBLE + 2) return list(rows);
  return (
    <>
      {list(rows.slice(0, VISIBLE))}
      <details className="border-t border-stone-100">
        <summary className="cursor-pointer py-2 text-sm text-stone-600 underline">{t("Mostra tutti ({n})", { n: rows.length })}</summary>
        {list(rows.slice(VISIBLE))}
      </details>
    </>
  );
}
