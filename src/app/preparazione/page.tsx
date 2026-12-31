import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Loading } from "@/components/lang";
import { PushToggle } from "@/components/push-toggle";
import { addDays, formatDay, isISODate, toRomeLocal, todayISO } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { SLOTS, slotOf, type FitnessRecord, type Slot } from "@/lib/types";
import { MarkForm } from "./mark-form";
import { RecordRow } from "./record-row";
import { TypesEditor } from "./types-editor";

export default function PreparazionePage({ searchParams }: PageProps<"/preparazione">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

/** Registro della preparazione fisica: chi si è presentato e che allenamento ha svolto. */
async function Content({ searchParams }: Pick<PageProps<"/preparazione">, "searchParams">) {
  const me = await requireRole("trainer", "admin");
  const [lang, sp] = await Promise.all([getLang(), searchParams]);
  const t = translator(lang);
  const today = todayISO();
  const day = isISODate(sp.giorno) && sp.giorno <= today ? sp.giorno : today;
  const slot = SLOTS.find((s) => s === sp.fascia) ?? slotOf(toRomeLocal(new Date()).slice(11));

  const supabase = await createClient();
  const [roster, records, types] = await Promise.all([
    supabase
      .rpc("fitness_roster", { p_day: day })
      .returns<{ id: string; first_name: string; last_name: string; slots: Slot[] }[]>(),
    supabase.rpc("fitness_day", { p_day: day }).returns<FitnessRecord[]>(),
    supabase.from("fitness_types").select("name").order("id"),
  ]);
  const missing = [roster.error, records.error, types.error].find(Boolean);
  if (missing)
    return (
      <p className="card text-sm">
        {["PGRST202", "PGRST205", "42P01", "42883"].includes(missing.code)
          ? t("Sezione non ancora attiva: esegui 14-preparazione-fisica.sql in Supabase.")
          : t("Errore nel caricamento: {error}", { error: missing.message })}
      </p>
    );

  const all = (records.data ?? []) as FitnessRecord[];
  const present = all.filter((r) => r.slot === slot);
  const done = new Set(present.map((r) => r.athlete_id));
  const athletes = ((roster.data ?? []) as { id: string; first_name: string; last_name: string; slots: Slot[] }[])
    .filter((a) => !done.has(a.id))
    .map((a) => ({ id: a.id, name: `${a.last_name} ${a.first_name}`.trim(), available: a.slots.includes(slot) }));
  const typeNames = (types.data ?? []).map((x) => x.name as string);
  const href = (d: string, s: Slot) => `/preparazione?giorno=${d}&fascia=${s}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={href(addDays(day, -1), slot)} className="btn-secondary" aria-label={t("Giorno precedente")}>←</Link>
        <div className="text-center">
          <h1 className="text-xl font-semibold">{t("Preparazione fisica")}</h1>
          <p className="text-sm text-stone-600">
            <span className="capitalize">{formatDay(day, lang)}</span>
            {day === today && ` · ${t("oggi")}`}
          </p>
        </div>
        {day < today ? (
          <Link href={href(addDays(day, 1), slot)} className="btn-secondary" aria-label={t("Giorno successivo")}>→</Link>
        ) : (
          <span className="btn-secondary opacity-30" aria-hidden>→</span>
        )}
      </div>

      {/* è la prima pagina che vede il preparatore: l'admin ha già l'invito in Disponibili */}
      {me.role === "trainer" && <PushToggle hideWhenOn prompt="Ricevi una notifica quando esce l'orario o c'è una comunicazione" />}

      <form className="flex items-center justify-center gap-2 text-sm" action="/preparazione">
        <input key={day} type="date" name="giorno" aria-label={t("Giorno")} max={today} defaultValue={day} className="input w-auto py-1" />
        <input type="hidden" name="fascia" value={slot} />
        <button className="btn-secondary py-1">{t("Vai")}</button>
      </form>

      <div className="grid grid-cols-2 rounded-lg bg-stone-100 p-0.5 text-center text-sm">
        {SLOTS.map((s) => (
          <Link
            key={s}
            href={href(day, s)}
            aria-current={s === slot ? "true" : undefined}
            className={`rounded-md py-2 ${s === slot ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
          >
            {t(s === "mattina" ? "Mattina" : "Pomeriggio")} ({all.filter((r) => r.slot === s).length})
          </Link>
        ))}
      </div>

      {/* l'admin ha tutto in Statistiche, accanto al tennis */}
      <Link
        href={me.role === "admin" ? "/admin/statistiche" : `/preparazione/riepilogo?mese=${day.slice(0, 7)}`}
        className="btn-secondary w-full"
      >
        📊 {t(me.role === "admin" ? "Statistiche" : "Riepilogo del mese")}
      </Link>

      <MarkForm key={`${day}${slot}`} day={day} slot={slot} athletes={athletes} types={typeNames} />

      <section className="card">
        <h2 className="font-semibold">
          {t("Presenti")} <span className="text-stone-500">({present.length})</span>
        </h2>
        {present.length === 0 ? (
          <p className="mt-1 text-sm text-stone-600">{t("Nessuno segnato in questa fascia.")}</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {present.map((r) => <RecordRow key={r.id} record={r} types={typeNames} />)}
          </ul>
        )}
      </section>

      <TypesEditor types={typeNames} />
    </div>
  );
}
