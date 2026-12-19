import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatDay, isISODate, todayISO } from "@/lib/dates";
import {
  RANKING_GROUPS,
  rankingGroup,
  rankingLabel,
  rankingSortKey,
  type RankingGroup,
} from "@/lib/ranking";
import { SLOTS, type Profile, type Slot } from "@/lib/types";
import { CopyButton } from "@/components/copy-button";

type Row = {
  slot: Slot;
  profiles: Pick<Profile, "id" | "first_name" | "last_name" | "ranking_type" | "ranking_value" | "role">;
};

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireRole("admin", "coach");
  const sp = await searchParams;
  const day = isISODate(sp.giorno) ? sp.giorno : todayISO();
  const level = RANKING_GROUPS.some((g) => g.id === sp.livello) ? (sp.livello as RankingGroup) : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("availability")
    .select("slot, profiles!inner(id, first_name, last_name, ranking_type, ranking_value, role)")
    .eq("day", day)
    .returns<Row[]>();

  const rows = (data ?? []).filter((r) => !level || rankingGroup(r.profiles) === level);
  const bySlot = Object.fromEntries(
    SLOTS.map((s) => [
      s,
      rows
        .filter((r) => r.slot === s)
        .map((r) => r.profiles)
        .sort(
          (a, b) =>
            rankingSortKey(a) - rankingSortKey(b) ||
            a.last_name.localeCompare(b.last_name, "it"),
        ),
    ]),
  ) as Record<Slot, Row["profiles"][]>;

  const morningIds = new Set(bySlot.mattina.map((p) => p.id));
  const both = new Set(bySlot.pomeriggio.filter((p) => morningIds.has(p.id)).map((p) => p.id));
  const uniqueCount = new Set(rows.map((r) => r.profiles.id)).size;

  const href = (params: { giorno?: string; livello?: string | null }) => {
    const q = new URLSearchParams();
    q.set("giorno", params.giorno ?? day);
    const l = params.livello === undefined ? level : params.livello;
    if (l) q.set("livello", l);
    return `/admin?${q}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={href({ giorno: addDays(day, -1) })} className="btn-secondary" aria-label="Giorno precedente">←</Link>
        <div className="text-center">
          <h1 className="text-xl font-semibold capitalize">{formatDay(day)}</h1>
          <p className="text-sm text-stone-600">
            {uniqueCount} atleti disponibili{day === todayISO() ? " · oggi" : ""}
          </p>
        </div>
        <Link href={href({ giorno: addDays(day, 1) })} className="btn-secondary" aria-label="Giorno successivo">→</Link>
      </div>

      <form className="flex items-center justify-center gap-2 text-sm" action="/admin">
        <input type="date" name="giorno" defaultValue={day} className="input w-auto py-1" />
        {level && <input type="hidden" name="livello" value={level} />}
        <button className="btn-secondary py-1">Vai</button>
      </form>

      <div className="flex flex-wrap justify-center gap-2 text-sm">
        <FilterChip href={href({ livello: null })} active={!level} label="Tutti" />
        {RANKING_GROUPS.map((g) => (
          <FilterChip key={g.id} href={href({ livello: g.id })} active={level === g.id} label={g.label} />
        ))}
      </div>

      {error && <p className="text-sm text-red-700">Errore nel caricamento: {error.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        {SLOTS.map((slot) => {
          const list = bySlot[slot];
          return (
            <section key={slot} className="card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold capitalize">
                  {slot} <span className="text-stone-500">({list.length})</span>
                </h2>
                {list.length > 0 && (
                  <CopyButton text={list.map((p) => `${p.last_name} ${p.first_name}`).join("\n")} />
                )}
              </div>
              {list.length === 0 ? (
                <p className="text-sm text-stone-500">Nessun atleta.</p>
              ) : (
                <ol className="divide-y divide-stone-100">
                  {list.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span>
                        {p.last_name} {p.first_name}
                        {both.has(p.id) && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                            mattina + pomeriggio
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-700">
                        {rankingLabel(p.ranking_type, p.ranking_value)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 ${active ? "border-green-700 bg-green-700 text-white" : "border-stone-300 bg-white"}`}
    >
      {label}
    </Link>
  );
}
