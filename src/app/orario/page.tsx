import { Suspense } from "react";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatDay, formatDeadline, isISODate, todayISO } from "@/lib/dates";
import { SURFACE_LABEL, type PublishedSession, type PublishedSnapshot } from "@/lib/types";
import { PrintButton } from "@/components/print-button";

export default function OrarioPage({ searchParams }: PageProps<"/orario">) {
  return (
    <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

const DOT = { terra_rossa: "bg-orange-700", cemento: "bg-sky-700" } as const;

async function Content({ searchParams }: Pick<PageProps<"/orario">, "searchParams">) {
  const me = await getCurrentProfile();
  const sp = await searchParams;
  const today = todayISO();
  const supabase = await createClient();

  // giorni pubblicati da oggi in avanti, per la navigazione
  const { data: days } = await supabase
    .from("training_days")
    .select("day")
    .not("published_at", "is", null)
    .gte("day", addDays(today, -1))
    .order("day")
    .limit(10);
  const publishedDays = (days ?? []).map((d) => d.day as string);

  const day = isISODate(sp.giorno)
    ? sp.giorno
    : (publishedDays.find((d) => d >= today) ?? today);

  const { data } = await supabase
    .from("training_days")
    .select("published_at, published_snapshot")
    .eq("day", day)
    .maybeSingle();
  const snapshot = data?.published_snapshot as PublishedSnapshot | null | undefined;
  const sessions = snapshot?.sessions ?? [];

  const mine = sessions.filter(
    (s) => s.athletes.some((a) => a.id === me.id) || s.coaches.some((c) => c.id === me.id),
  );
  const byCourt = new Map<number, { court: PublishedSession["court"]; list: PublishedSession[] }>();
  for (const s of sessions) {
    const g = byCourt.get(s.court.id) ?? { court: s.court, list: [] };
    g.list.push(s);
    byCourt.set(s.court.id, g);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link href={`/orario?giorno=${addDays(day, -1)}`} className="btn-secondary">←</Link>
        <h1 className="text-center text-xl font-semibold capitalize">Orario · {formatDay(day)}</h1>
        <Link href={`/orario?giorno=${addDays(day, 1)}`} className="btn-secondary">→</Link>
      </div>
      <h1 className="hidden text-2xl font-bold capitalize print:block">Orario allenamenti · {formatDay(day)}</h1>

      {publishedDays.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2 text-sm print:hidden">
          {publishedDays.map((d) => (
            <Link
              key={d}
              href={`/orario?giorno=${d}`}
              className={`rounded-full border px-3 py-1 capitalize ${d === day ? "border-green-700 bg-green-700 text-white" : "border-stone-300 bg-white"}`}
            >
              {formatDay(d, { weekday: "short", month: "short" })}
            </Link>
          ))}
        </div>
      )}

      {!snapshot ? (
        <div className="card text-center text-sm text-stone-600">
          L&apos;orario di questo giorno non è ancora stato pubblicato.
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Pubblicato {data?.published_at ? formatDeadline(data.published_at) : ""}</span>
            <PrintButton />
          </div>

          {me.role !== "admin" && (
            <section className="card border-green-300 bg-green-50 print:hidden">
              <h2 className="mb-2 font-semibold">I miei allenamenti</h2>
              {mine.length === 0 ? (
                <p className="text-sm text-stone-600">Oggi non sei in programma.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {mine.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-2">
                      <strong className="tabular-nums">{s.start}–{s.end}</strong>
                      <span className={`h-2.5 w-2.5 rounded-full ${DOT[s.court.surface]}`} />
                      <span>{s.court.name}</span>
                      <span className="text-stone-600">con {s.coaches.map((c) => c.name).join(", ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-2">
            {[...byCourt.values()].map(({ court, list }) => (
              <section key={court.id} className="card break-inside-avoid p-3 print:shadow-none">
                <h2 className="mb-2 flex items-center gap-2 font-semibold">
                  <span className={`h-3 w-3 rounded-full ${DOT[court.surface]}`} />
                  {court.name}
                  <span className="text-xs font-normal text-stone-500">{SURFACE_LABEL[court.surface]}</span>
                </h2>
                <div className="space-y-2">
                  {list.map((s) => (
                    <div key={s.id} className="rounded-lg bg-stone-50 p-2 text-sm">
                      <div className="font-semibold tabular-nums">
                        {s.start}–{s.end}
                        {s.label && <span className="ml-1 font-normal text-stone-600">· {s.label}</span>}
                      </div>
                      <div className="text-xs text-stone-600">🧢 {s.coaches.map((c) => c.name).join(", ")}</div>
                      <ul className="mt-1">
                        {s.athletes.map((a) => (
                          <li key={a.id} className={a.id === me.id ? "font-semibold text-green-800" : ""}>
                            {a.name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
