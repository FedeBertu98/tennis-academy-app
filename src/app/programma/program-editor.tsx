"use client";

import { useState, useTransition } from "react";
import { useLang, useT } from "@/components/lang";
import { addDays, formatDay } from "@/lib/dates";
import { MAX_GOAL, MAX_TEXT, cleanDays, dayOf, isWeekCount, type Program, type ProgramDays } from "@/lib/program";
import type { Slot } from "@/lib/types";
import { saveProgram } from "./actions";

/** Programma della settimana per l'admin: "children" è quello che vede lo staff, sostituito dal modulo mentre si modifica. */
export function ProgramEditor({
  group,
  week,
  slots,
  program,
  previous,
  others,
  written,
  children,
}: {
  /** null = programma generale */
  group: number | null;
  week: string;
  /** giorni e fasce da compilare: quelli di allenamento e quelli già scritti */
  slots: [weekday: string, slots: Slot[]][];
  program: Program | null;
  /** ultimo programma scritto prima di questa settimana, da cui copiare */
  previous: Program | null;
  /** programmi degli altri gruppi in questa settimana, da cui copiare */
  others: { name: string; program: Program }[];
  /** settimane successive che hanno già un programma */
  written: string[];
  children: React.ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState<ProgramDays>({});
  const [repeat, setRepeat] = useState("1");
  const [notify, setNotify] = useState(true);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const count = Number(repeat);
  const lastWeek = isWeekCount(count) ? addDays(week, (count - 1) * 7) : null;
  const until = lastWeek && formatDay(dayOf(lastWeek, "7"), lang, { weekday: undefined, year: "numeric" });

  function edit() {
    setGoal(program?.goal ?? "");
    setDays(program?.days ?? {});
    setRepeat("1");
    setNotify(!program);
    setDone(null);
    setError(null);
    setOpen(true);
  }

  function copyFrom(source: Program) {
    const written = goal.trim() || Object.keys(cleanDays(days)).length;
    if (written && !confirm(t("Sostituire quello che hai scritto con il programma copiato?"))) return;
    // solo le fasce che si vedono qui: le altre verrebbero salvate senza poterle controllare
    setDays(Object.fromEntries(slots.map(([d, list]) => [d, Object.fromEntries(list.map((s) => [s, source.days[d]?.[s] ?? ""]))])));
    setGoal(source.goal);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lastWeek) return setError(t("Scrivi un numero di settimane, da 1 in su."));
    setError(null);
    const replaced = written.filter((w) => w <= lastWeek);
    // oltre un anno può essere un numero scritto per sbaglio
    if (count > 52 && !confirm(t("Salvare il programma per {n} settimane, fino al {day}?", { n: count, day: until! }))) return;
    if (
      replaced.length &&
      !confirm(
        replaced.length > 12
          ? t("C'è già un programma in {n} di queste settimane. Sostituirlo?", { n: replaced.length })
          : t("C'è già un programma nelle settimane del: {days}. Sostituirlo?", {
              days: replaced.map((w) => formatDay(w, lang, { weekday: undefined })).join(", "),
            }),
      )
    )
      return;
    startTransition(async () => {
      const res = await saveProgram({ group, week, goal, days, repeat: count, notify });
      if ("error" in res) return setError(res.error);
      setDone(res.ok);
      setOpen(false);
    });
  }

  if (!open)
    return (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn" onClick={edit}>
            {program ? `✎ ${t("Modifica programma")}` : `＋ ${t("Scrivi il programma")}`}
          </button>
          {done && <span className="text-sm text-emerald-700" role="status">✓ {done}</span>}
        </div>
        {children}
      </>
    );

  return (
    <form onSubmit={submit} className="space-y-4">
      {(previous || others.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {previous && (
            <button type="button" className="btn-secondary" onClick={() => copyFrom(previous)}>
              {t("Copia dalla settimana del {day}", { day: formatDay(previous.week, lang, { weekday: undefined }) })}
            </button>
          )}
          {others.map((o) => (
            <button key={o.program.group_id ?? "generale"} type="button" className="btn-secondary" onClick={() => copyFrom(o.program)}>
              {t("Copia da {name}", { name: o.name })}
            </button>
          ))}
        </div>
      )}
      <div className="card">
        <label className="label" htmlFor="obiettivo">{t("Obiettivo della settimana")}</label>
        <textarea id="obiettivo" className="input" rows={2} maxLength={MAX_GOAL} value={goal} onChange={(e) => setGoal(e.target.value)} />
      </div>
      {slots.map(([d, list]) => (
        <fieldset key={d} className="card">
          <legend className="sr-only">{formatDay(dayOf(week, d), lang)}</legend>
          <p className="font-display text-lg font-semibold first-letter:uppercase" aria-hidden>{formatDay(dayOf(week, d), lang)}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {list.map((s) => (
              <div key={s}>
                <label className="label" htmlFor={`g${d}-${s}`}>{t(s === "mattina" ? "Mattina" : "Pomeriggio")}</label>
                <textarea
                  id={`g${d}-${s}`}
                  className="input"
                  rows={5}
                  maxLength={MAX_TEXT}
                  value={days[d]?.[s] ?? ""}
                  onChange={(e) => setDays({ ...days, [d]: { ...days[d], [s]: e.target.value } })}
                />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="card">
        <label className="label" htmlFor="settimane">{t("Per quante settimane vale")}</label>
        <input
          id="settimane"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          required
          className="input"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
        />
        {until && count > 1 && (
          <p className="mt-1 text-xs text-stone-500">
            {t("Fino al {day}.", { day: until })} {t("Ogni settimana si può poi modificare da sola. I giorni senza allenamento restano vuoti.")}
          </p>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        {t("Invia una notifica ad allenatori e preparatori")}
      </label>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva programma")}</button>
        <button type="button" className="btn-secondary" disabled={pending} onClick={() => setOpen(false)}>{t("Annulla")}</button>
      </div>
    </form>
  );
}
