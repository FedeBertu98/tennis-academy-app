"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/components/lang";
import type { Key } from "@/lib/i18n";

export type AthleteRow = {
  id: string;
  name: string;
  ranking: string;
  inactive: boolean;
  days: number;
  offered: number;
  rate: number;
  sessions: number;
  hours: string;
};

type Sort = "most" | "least" | "name";
const SORTS: { id: Sort; label: Key }[] = [
  { id: "most", label: "Più presenti" },
  { id: "least", label: "Meno presenti" },
  { id: "name", label: "Nome" },
];

const byName = (a: AthleteRow, b: AthleteRow) => a.name.localeCompare(b.name, "it");
const COMPARE: Record<Sort, (a: AthleteRow, b: AthleteRow) => number> = {
  most: (a, b) => b.rate - a.rate || b.days - a.days || byName(a, b),
  least: (a, b) => a.rate - b.rate || a.days - b.days || byName(a, b),
  name: byName,
};

export function AthletesList({ rows, query }: { rows: AthleteRow[]; query: string }) {
  const t = useT();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("most");
  const q = search.trim().toLowerCase();
  const list = rows.filter((r) => r.name.toLowerCase().includes(q)).sort(COMPARE[sort]);

  return (
    <section className="card">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          {t("Atleti")} <span className="text-stone-500">({list.length})</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Cerca atleta…")}
            aria-label={t("Cerca atleta…")}
            className="input w-40 py-1"
          />
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t("Ordine")} className="input w-auto py-1">
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>{t(s.label)}</option>
            ))}
          </select>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-stone-500">{t("Nessun atleta.")}</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {list.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/statistiche/${r.id}?${query}`} className="flex items-center gap-3 py-2 text-sm hover:bg-stone-50">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {r.name || <span className="text-stone-400">{t("(senza nome)")}</span>}{" "}
                    <span className="text-xs font-normal text-stone-500">{r.ranking}</span>
                    {r.inactive && (
                      <span className="ml-1 rounded bg-stone-200 px-1.5 py-0.5 text-xs font-semibold">{t("disattivato")}</span>
                    )}
                  </div>
                  <div className="text-xs text-stone-500">
                    {t("giorni presenti: {n} su {tot}", { n: r.days, tot: r.offered })} · {t("allenamenti in orario: {n}, ore: {h}", { n: r.sessions, h: r.hours })}
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-gold-100" aria-hidden>
                    <div className="h-full rounded-full bg-gold-600" style={{ width: `${r.rate}%` }} />
                  </div>
                </div>
                <span className="w-12 shrink-0 text-right font-semibold tabular-nums">{r.offered ? `${r.rate}%` : "–"}</span>
                <span className="text-stone-400">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
