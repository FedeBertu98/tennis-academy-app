import { Fragment, Suspense } from "react";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { isCoaching } from "@/lib/coaching";
import { Loading } from "@/components/lang";
import { translator, type Translate } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatDay, formatDeadline, isISODate, todayISO } from "@/lib/dates";
import { slotOf, type PublishedSession, type PublishedSnapshot } from "@/lib/types";
import { surfaceColor, surfaceName, type SurfaceInfo } from "@/lib/surfaces";
import { loadSurfaces } from "@/lib/surfaces-server";
import { CancelledTag } from "@/components/cancelled-tag";
import { GuestTag } from "@/components/guest-tag";
import { PrintButton } from "@/components/print-button";
import { PushToggle } from "@/components/push-toggle";
import { MarkScheduleSeen } from "./mark-seen";

export default function OrarioPage({ searchParams }: PageProps<"/orario">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/orario">, "searchParams">) {
  const [me, lang] = await Promise.all([getCurrentProfile(), getLang()]);
  const t = translator(lang);
  const sp = await searchParams;
  const today = todayISO();
  const supabase = await createClient();
  const { surfaces } = await loadSurfaces(supabase);

  // giorni con un orario uscito o cambiato che questa persona non ha ancora aperto. Si leggono prima
  // dell'orario: se cambia nel frattempo, resta una novità
  const { data: newsRows } = await supabase.from("schedule_news").select("day, updated_at").gte("day", today);
  const news = new Map((newsRows ?? []).map((n) => [n.day as string, n.updated_at as string]));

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
  // lo staff vede tutte le assenze, un atleta solo le proprie
  const { data: absences } = await supabase.from("absences").select("athlete_id, slot").eq("day", day);
  // assenze degli allenatori: l'admin le vede tutte, un allenatore solo le proprie
  const { data: coachAbsences } =
    me.role === "athlete"
      ? { data: [] }
      : await supabase.from("coach_absences").select("coach_id, slot").eq("day", day);
  const absent = new Set([
    ...(absences ?? []).map((a) => `${a.athlete_id}|${a.slot}`),
    ...(coachAbsences ?? []).map((a) => `${a.coach_id}|${a.slot}`),
  ]);

  // l'orario pubblicato è in ordine di campo: qui conta l'ora di inizio (a pari ora resta l'ordine dei campi)
  const mine = sessions
    .filter(
      (s) =>
        s.kind !== "blocked" &&
        (s.athletes.some((a) => a.id === me.id) || s.coaches.some((c) => c.id === me.id)),
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  // un admin vede i propri allenamenti solo se allena anche lui
  const showMine =
    me.role === "athlete" ||
    me.role === "coach" ||
    (me.role === "admin" && (mine.length > 0 || (await isCoaching(supabase, me.id))));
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
        <h1 className="text-center text-xl font-semibold capitalize">{t("Orario")} · {formatDay(day, lang)}</h1>
        <Link href={`/orario?giorno=${addDays(day, 1)}`} className="btn-secondary">→</Link>
      </div>
      <h1 className="hidden text-2xl font-bold capitalize print:block">{t("Orario allenamenti")} · {formatDay(day, lang)}</h1>

      {snapshot && news.has(day) && <MarkScheduleSeen day={day} until={news.get(day)!} />}
      <PushToggle />

      {publishedDays.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2 text-sm print:hidden">
          {publishedDays.map((d) => (
            <Link
              key={d}
              href={`/orario?giorno=${d}`}
              className={`rounded-full border px-3 py-1 capitalize ${d === day ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white"}`}
            >
              {formatDay(d, lang, { weekday: "short", month: "short" })}
              {d !== day && news.has(d) && (
                <span role="img" aria-label={t("da vedere")} className="ml-1.5 inline-block h-2.5 w-2.5 rounded-full bg-red-600" />
              )}
            </Link>
          ))}
        </div>
      )}

      {!snapshot ? (
        <div className="card text-center text-sm text-stone-600">
          {t("L'orario di questo giorno non è ancora stato pubblicato.")}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{t("Pubblicato {when}", { when: data?.published_at ? formatDeadline(data.published_at, lang) : "" })}</span>
            <PrintButton day={day} />
          </div>

          {showMine && (
            <section className="card border-brand-300 bg-brand-50 print:hidden">
              <h2 className="mb-2 font-semibold">{t("I miei allenamenti")}</h2>
              {mine.length === 0 ? (
                <p className="text-sm text-stone-600">{t("Oggi non sei in programma.")}</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {mine.map((s) => {
                    const isCoach = s.coaches.some((c) => c.id === me.id);
                    const myNote = s.athletes.find((a) => a.id === me.id)?.note;
                    const iAmAbsent = absent.has(`${me.id}|${slotOf(s.start)}`);
                    const others = s.athletes.filter((a) => a.id !== me.id);
                    const guests = s.guests ?? [];
                    const otherCoaches = s.coaches.filter((c) => c.id !== me.id);
                    return (
                      <li key={s.id} className="rounded-lg bg-white p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className={`tabular-nums ${s.cancelled ? "text-stone-500 line-through" : ""}`}>{s.start}–{s.end}</strong>
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: surfaceColor(surfaces, s.court.surface) }} />
                          <span>{s.court.name}</span>
                          {s.cancelled && <CancelledTag />}
                          {iAmAbsent && <AbsentTag t={t} />}
                          {myNote && <span className="rounded bg-amber-100 px-1 text-xs">{myNote}</span>}
                          {s.label && <span className="text-xs text-stone-500">{s.label}</span>}
                        </div>
                        {s.cancelled && s.cancel_message && <p className="mt-1">{s.cancel_message}</p>}
                        {isCoach ? (
                          <div className="mt-1 text-stone-700">
                            <span className="text-stone-500">{t("Giocatori:")} </span>
                            {s.athletes.length === 0 && guests.length === 0 && t("nessuno")}
                            {s.athletes.map((a, i) => (
                              <span key={a.id}>
                                {i > 0 && ", "}
                                {a.name}
                                {absent.has(`${a.id}|${slotOf(s.start)}`) && <AbsentTag t={t} />}
                                {a.note && <span className="ml-1 rounded bg-amber-100 px-1 text-xs">{a.note}</span>}
                              </span>
                            ))}
                            {guests.map((g, i) => (
                              <span key={g.id}>
                                {i + s.athletes.length > 0 && ", "}
                                {g.name}
                                <GuestTag />
                                {g.level && <span className="ml-1 text-xs text-stone-500">{g.level}</span>}
                                {g.note && <span className="ml-1 rounded bg-amber-100 px-1 text-xs">{g.note}</span>}
                              </span>
                            ))}
                          </div>
                        ) : (
                          others.length + guests.length > 0 && (
                            <div className="mt-1 text-stone-700">
                              <span className="text-stone-500">{t("Con:")} </span>
                              {others.map((a) => a.name).join(", ")}
                              {guests.map((g, i) => (
                                <span key={g.id}>
                                  {i + others.length > 0 && ", "}
                                  {g.name}
                                  <GuestTag />
                                </span>
                              ))}
                            </div>
                          )
                        )}
                        {(isCoach ? otherCoaches : s.coaches).length > 0 && (
                          <div className="text-stone-600">
                            <span className="text-stone-500">{t(isCoach ? "Insieme a:" : "Allenatore:")} </span>
                            {(isCoach ? otherCoaches : s.coaches).map((c) => c.name).join(", ")}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {me.role === "athlete" && day >= today && mine.length > 0 && (
                <p className="mt-2 text-xs text-stone-600">
                  {t("Non puoi venire?")}{" "}
                  <Link href="/presenze" className="underline">{t("Comunica l'assenza da Presenze")}</Link>
                </p>
              )}
              {me.role === "coach" && day >= today && mine.length > 0 && (
                <p className="mt-2 text-xs text-stone-600">
                  {t("Non puoi esserci?")}{" "}
                  <Link href={`/assenze?giorno=${day}`} className="underline">{t("Segna un'assenza")}</Link>
                </p>
              )}
            </section>
          )}

          <ScheduleTable sessions={sessions} surfaces={surfaces} meId={me.id} absent={absent} t={t} />

          <div className="grid gap-3 sm:grid-cols-2 md:hidden print:hidden">
            {[...byCourt.values()].map(({ court, list }) => (
              <section key={court.id} className="card p-3">
                <h2 className="mb-2 flex items-center gap-2 font-semibold">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: surfaceColor(surfaces, court.surface) }} />
                  {court.name}
                  <span className="text-xs font-normal text-stone-500">{surfaceName(surfaces, court.surface, t)}</span>
                </h2>
                <div className="space-y-2">
                  {list.map((s) => (
                    <SessionBox key={s.id} s={s} meId={me.id} absent={absent} t={t} showTime />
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

function AbsentTag({ t }: { t: Translate }) {
  return <span className="ml-1 rounded bg-red-100 px-1 text-xs font-normal text-red-800">{t("assente")}</span>;
}

function SessionBox({
  s,
  meId,
  absent,
  t,
  showTime,
}: {
  s: PublishedSession;
  meId: string;
  /** assenze comunicate: `${idAtleta}|${fascia}` */
  absent: Set<string>;
  t: Translate;
  showTime?: boolean;
}) {
  if (s.kind === "blocked")
    return (
      <div className="h-full rounded bg-fuchsia-200 p-1.5 text-xs text-fuchsia-900 print:bg-fuchsia-300">
        {showTime && <span className="font-semibold">{s.start}–{s.end} · </span>}
        {t("Occupato")}{s.label ? ` · ${s.label}` : ""}
      </div>
    );
  return (
    <div className={`rounded bg-stone-50 p-1.5 text-sm ${s.cancelled ? "text-stone-500" : ""} print:bg-transparent print:p-0 print:text-[10px]`}>
      {(showTime || s.cancelled) && (
        <div className="flex flex-wrap items-center justify-between gap-1">
          {showTime && <span className={`font-semibold tabular-nums ${s.cancelled ? "line-through" : ""}`}>{s.start}–{s.end}</span>}
          {s.cancelled && <CancelledTag />}
        </div>
      )}
      {s.label && <div className="text-xs text-stone-600">{s.label}</div>}
      <ul>
        {s.athletes.map((a) => (
          <li key={a.id} className={a.id === meId ? `font-semibold ${s.cancelled ? "" : "text-brand-800"}` : ""}>
            {a.name}
            {absent.has(`${a.id}|${slotOf(s.start)}`) && <AbsentTag t={t} />}
            {a.note && <span className="ml-1 text-xs text-stone-500">{a.note}</span>}
          </li>
        ))}
        {(s.guests ?? []).map((g) => (
          <li key={`g${g.id}`}>
            {g.name}
            <GuestTag />
            {g.note && <span className="ml-1 text-xs text-stone-500">{g.note}</span>}
          </li>
        ))}
      </ul>
      <div className={`mt-1 text-xs font-semibold ${s.cancelled ? "" : "text-stone-700"} print:text-[10px]`}>
        {s.coaches.map((c, i) => (
          <span key={c.id}>
            {i > 0 && ", "}
            {c.name}
            {absent.has(`${c.id}|${slotOf(s.start)}`) && <AbsentTag t={t} />}
          </span>
        ))}
      </div>
    </div>
  );
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const endMin = (s: PublishedSession) => (s.end ? toMin(s.end) : toMin(s.start) + 60);
const ROW = 15; // minuti per riga della griglia

/** Calendario: orari ogni mezz'ora a sinistra, ogni allenamento alto quanto dura. */
function ScheduleTable({ sessions, surfaces, meId, absent, t }: { sessions: PublishedSession[]; surfaces: SurfaceInfo[]; meId: string; absent: Set<string>; t: Translate }) {
  const courts = [...new Map(sessions.map((s) => [s.court.id, s.court])).values()];
  const parts = (["mattina", "pomeriggio"] as const)
    .map((slot) => {
      const list = sessions.filter((s) => slotOf(s.start) === slot);
      if (!list.length) return null;
      const from = Math.floor(Math.min(...list.map((s) => toMin(s.start))) / 30) * 30;
      const to = Math.ceil(Math.max(...list.map(endMin)) / 30) * 30;
      return { title: t(slot === "mattina" ? "Mattina" : "Pomeriggio"), list, from, to };
    })
    .filter((p) => p !== null);

  return (
    <div className="hidden space-y-3 md:block print:block">
      {parts.map((p) => {
        const rows = (p.to - p.from) / ROW;
        const ticks = Array.from({ length: (p.to - p.from) / 30 }, (_, i) => p.from + i * 30);
        return (
          <section key={p.title} className="overflow-x-auto rounded-xl border border-[#e5e5e5] bg-white">
            <div className="bg-gold-200 p-1 text-center text-xs font-bold uppercase tracking-wide text-brand-700">{p.title}</div>
            <div
              className="grid text-sm"
              style={{
                gridTemplateColumns: `3.5rem repeat(${courts.length}, minmax(7.5rem, 1fr))`,
                gridTemplateRows: `auto repeat(${rows}, minmax(1.6rem, auto))`,
              }}
            >
              <div className="bg-brand-700" />
              {courts.map((c, i) => (
                <div
                  key={c.id}
                  className="p-1 text-center text-xs font-bold text-white"
                  style={{ gridColumn: i + 2, gridRow: 1, backgroundColor: surfaceColor(surfaces, c.surface, "table") }}
                >
                  {c.name}
                </div>
              ))}
              {ticks.map((min) => {
                const r = (min - p.from) / ROW + 2;
                const full = min % 60 === 0;
                return (
                  <Fragment key={min}>
                    <div
                      className={`border-t px-1 pt-0.5 text-xs tabular-nums ${full ? "border-stone-300 font-bold text-red-700" : "border-dashed border-stone-200 text-stone-400"}`}
                      style={{ gridColumn: 1, gridRow: `${r} / span 2` }}
                    >
                      {fmtMin(min)}
                    </div>
                    <div
                      className={`border-t ${full ? "border-stone-300" : "border-dashed border-stone-200"}`}
                      style={{ gridColumn: `2 / span ${courts.length}`, gridRow: `${r} / span 2` }}
                    />
                  </Fragment>
                );
              })}
              {p.list.map((s) => {
                const ci = courts.findIndex((c) => c.id === s.court.id);
                const r1 = Math.round((toMin(s.start) - p.from) / ROW) + 2;
                const span = Math.max(1, Math.round((endMin(s) - toMin(s.start)) / ROW));
                return (
                  <div
                    key={s.id}
                    className={`z-10 m-0.5 overflow-hidden rounded-md border ${s.kind === "blocked" ? "border-fuchsia-400 bg-fuchsia-200" : "border-stone-300 bg-white"}`}
                    style={{ gridColumn: ci + 2, gridRow: `${r1} / span ${span}` }}
                  >
                    <div className={`border-b px-1.5 py-0.5 text-xs font-bold tabular-nums ${s.cancelled ? "border-red-200 bg-red-50 text-stone-500 line-through" : "border-gold-400 bg-gold-100"}`}>
                      {s.start}
                      {s.end && `–${s.end}`}
                    </div>
                    <div className="p-1">
                      <SessionBox s={s} meId={meId} absent={absent} t={t} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
