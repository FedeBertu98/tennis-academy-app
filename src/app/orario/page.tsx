import { Fragment, Suspense } from "react";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatDay, formatDeadline, isISODate, todayISO } from "@/lib/dates";
import { SURFACE_LABEL, slotOf, type PublishedSession, type PublishedSnapshot } from "@/lib/types";
import { PrintButton } from "@/components/print-button";
import { PushToggle } from "@/components/push-toggle";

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
    (s) =>
      s.kind !== "blocked" &&
      (s.athletes.some((a) => a.id === me.id) || s.coaches.some((c) => c.id === me.id)),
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

      {me.role !== "admin" && <PushToggle />}

      {publishedDays.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2 text-sm print:hidden">
          {publishedDays.map((d) => (
            <Link
              key={d}
              href={`/orario?giorno=${d}`}
              className={`rounded-full border px-3 py-1 capitalize ${d === day ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white"}`}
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
            <PrintButton day={day} />
          </div>

          {me.role !== "admin" && (
            <section className="card border-brand-300 bg-brand-50 print:hidden">
              <h2 className="mb-2 font-semibold">I miei allenamenti</h2>
              {mine.length === 0 ? (
                <p className="text-sm text-stone-600">Oggi non sei in programma.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {mine.map((s) => {
                    const isCoach = s.coaches.some((c) => c.id === me.id);
                    const myNote = s.athletes.find((a) => a.id === me.id)?.note;
                    const others = s.athletes.filter((a) => a.id !== me.id);
                    const otherCoaches = s.coaches.filter((c) => c.id !== me.id);
                    return (
                      <li key={s.id} className="rounded-lg bg-white p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="tabular-nums">{s.start}–{s.end}</strong>
                          <span className={`h-2.5 w-2.5 rounded-full ${DOT[s.court.surface]}`} />
                          <span>{s.court.name}</span>
                          {myNote && <span className="rounded bg-amber-100 px-1 text-xs">{myNote}</span>}
                          {s.label && <span className="text-xs text-stone-500">{s.label}</span>}
                        </div>
                        {isCoach ? (
                          <div className="mt-1 text-stone-700">
                            <span className="text-stone-500">Giocatori: </span>
                            {s.athletes.length
                              ? s.athletes.map((a, i) => (
                                  <span key={a.id}>
                                    {i > 0 && ", "}
                                    {a.name}
                                    {a.note && <span className="ml-1 rounded bg-amber-100 px-1 text-xs">{a.note}</span>}
                                  </span>
                                ))
                              : "nessuno"}
                          </div>
                        ) : (
                          others.length > 0 && (
                            <div className="mt-1 text-stone-700">
                              <span className="text-stone-500">Con: </span>
                              {others.map((a) => a.name).join(", ")}
                            </div>
                          )
                        )}
                        {(isCoach ? otherCoaches : s.coaches).length > 0 && (
                          <div className="text-stone-600">
                            <span className="text-stone-500">{isCoach ? "Insieme a: " : "Allenatore: "}</span>
                            {(isCoach ? otherCoaches : s.coaches).map((c) => c.name).join(", ")}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          <ScheduleTable sessions={sessions} meId={me.id} />

          <div className="grid gap-3 sm:grid-cols-2 md:hidden print:hidden">
            {[...byCourt.values()].map(({ court, list }) => (
              <section key={court.id} className="card p-3">
                <h2 className="mb-2 flex items-center gap-2 font-semibold">
                  <span className={`h-3 w-3 rounded-full ${DOT[court.surface]}`} />
                  {court.name}
                  <span className="text-xs font-normal text-stone-500">{SURFACE_LABEL[court.surface]}</span>
                </h2>
                <div className="space-y-2">
                  {list.map((s) => (
                    <SessionBox key={s.id} s={s} meId={me.id} showTime />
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

function SessionBox({ s, meId, showTime }: { s: PublishedSession; meId: string; showTime?: boolean }) {
  if (s.kind === "blocked")
    return (
      <div className="h-full rounded bg-fuchsia-200 p-1.5 text-xs text-fuchsia-900 print:bg-fuchsia-300">
        {showTime && <span className="font-semibold">{s.start}–{s.end} · </span>}
        Occupato{s.label ? ` · ${s.label}` : ""}
      </div>
    );
  return (
    <div className="rounded bg-stone-50 p-1.5 text-sm print:bg-transparent print:p-0 print:text-[10px]">
      {showTime && (
        <div className="font-semibold tabular-nums">
          {s.start}–{s.end}
        </div>
      )}
      {s.label && <div className="text-xs text-stone-600">{s.label}</div>}
      <ul>
        {s.athletes.map((a) => (
          <li key={a.id} className={a.id === meId ? "font-semibold text-brand-800" : ""}>
            {a.name}
            {a.note && <span className="ml-1 text-xs text-stone-500">{a.note}</span>}
          </li>
        ))}
      </ul>
      <div className="mt-1 text-xs font-semibold text-stone-700 print:text-[10px]">
        {s.coaches.map((c) => c.name).join(", ")}
      </div>
    </div>
  );
}

/** Tabella come il foglio cartaceo: campi in colonna, orari in riga, mattina e pomeriggio. */
function ScheduleTable({ sessions, meId }: { sessions: PublishedSession[]; meId: string }) {
  const courts = [...new Map(sessions.map((s) => [s.court.id, s.court])).values()];
  const starts = [...new Set(sessions.map((s) => s.start))].sort();
  const parts = [
    { title: "Mattina", rows: starts.filter((t) => slotOf(t) === "mattina") },
    { title: "Pomeriggio", rows: starts.filter((t) => slotOf(t) === "pomeriggio") },
  ].filter((p) => p.rows.length);

  return (
    <div className="hidden overflow-x-auto md:block print:block">
      <table className="w-full table-fixed border-collapse text-left text-sm print:text-[10px]">
        <thead>
          <tr>
            <th className="w-16 border border-stone-200 bg-stone-100 p-1" />
            {courts.map((c) => (
              <th
                key={c.id}
                className={`border border-stone-200 p-1 text-center text-xs font-bold text-white ${
                  c.surface === "terra_rossa" ? "bg-orange-500" : "bg-stone-400"
                }`}
              >
                {c.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => (
            <Fragment key={part.title}>
              <tr>
                <td colSpan={courts.length + 1} className="bg-yellow-200 p-1 text-center text-xs font-bold uppercase tracking-wide">
                  {part.title}
                </td>
              </tr>
              {part.rows.map((t) => (
                <tr key={t} className="break-inside-avoid">
                  <td className="border border-stone-200 p-1 align-top font-semibold tabular-nums text-red-700">{t}</td>
                  {courts.map((c) => {
                    const here = sessions.filter((s) => s.court.id === c.id && s.start === t);
                    return (
                      <td key={c.id} className="border border-stone-200 p-1 align-top">
                        {here.map((s) => (
                          <div key={s.id} className="space-y-0.5">
                            {s.end && <div className="text-[10px] text-stone-400">fino {s.end}</div>}
                            <SessionBox s={s} meId={meId} />
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
