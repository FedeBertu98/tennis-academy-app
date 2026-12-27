import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { Loading } from "@/components/lang";
import type { Key } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { slotStarts } from "@/lib/late-requests";
import { readSlotSets } from "@/lib/slot-sets";
import { LateForm } from "./late-form";
import { ReminderForm } from "./reminder-form";
import { SlotSetsForm } from "./slot-sets-form";
import { saveSettings, saveWeeklySlots } from "../actions";

export default function ImpostazioniPage() {
  return (
    <div className="space-y-4">
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const me = await requirePermission("courts");
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from("settings")
    .select("deadline_time, days_before, standard_slots, slot_sets, weekly_slots, reminder_minutes, reminder_only_missing")
    .eq("id", 1)
    .single();
  const time = (data?.deadline_time ?? "20:00").slice(0, 5);
  const before = data?.days_before ?? 1;

  // letta a parte: finché la migration 08 non è stata eseguita la colonna non esiste
  const { data: late, error: lateError } = await supabase
    .from("settings")
    .select("late_request_minutes")
    .eq("id", 1)
    .single();
  const slotSets = readSlotSets(data, t("Fasce standard"));

  // chi ha il permesso sui campi cambia solo le fasce: le altre impostazioni sono degli admin
  if (me.role !== "admin")
    return (
      <>
        <h1 className="text-xl font-semibold">{t("Fasce standard")}</h1>
        <SlotSetsForm sets={slotSets} />
      </>
    );

  const weekly = (data?.weekly_slots as Record<string, string[]> | undefined) ?? {};
  const DAYS: Key[] = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

  return (
    <>
    <h1 className="text-xl font-semibold">{t("Impostazioni")}</h1>
    <form action={saveWeeklySlots} className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("Giorni di allenamento")}</h2>
        <p className="text-sm text-stone-600">
          {t("Nei giorni e nelle fasce non spuntate gli atleti non possono segnare la presenza e non compare il conto alla rovescia. Per un singolo giorno (festività, eventi) puoi fare un'eccezione dalla pagina Disponibili.")}
        </p>
      </div>
      <table className="text-sm">
        <thead>
          <tr className="text-left text-stone-500">
            <th className="pr-6 font-medium" />
            <th className="px-3 font-medium">{t("Mattina")}</th>
            <th className="px-3 font-medium">{t("Pomeriggio")}</th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map((name, i) => {
            const d = String(i + 1);
            return (
              <tr key={d}>
                <td className="py-1 pr-6">{t(name)}</td>
                {["mattina", "pomeriggio"].map((s) => (
                  <td key={s} className="px-3 text-center">
                    <input type="checkbox" name={`${d}-${s}`} defaultChecked={(weekly[d] ?? []).includes(s)} className="h-4 w-4" />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <button className="btn">{t("Salva giorni")}</button>
    </form>

    <form action={saveSettings} className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("Scadenza per comunicare la presenza")}</h2>
        <p className="text-sm text-stone-600">
          {t("Regola valida per tutti i giorni. Per un singolo giorno puoi cambiarla dalla pagina Disponibili.")}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <div>
          <label className="label" htmlFor="deadline_time">{t("Entro le ore")}</label>
          <input id="deadline_time" name="deadline_time" type="time" className="input w-auto" defaultValue={time} required />
        </div>
        <div>
          <label className="label" htmlFor="days_before">{t("del")}</label>
          <select id="days_before" name="days_before" className="input w-auto" defaultValue={String(before)}>
            <option value="0">{t("giorno stesso")}</option>
            <option value="1">{t("giorno prima")}</option>
            <option value="2">{t("{n} giorni prima", { n: 2 })}</option>
            <option value="3">{t("{n} giorni prima", { n: 3 })}</option>
          </select>
        </div>
        <button className="btn">{t("Salva")}</button>
      </div>
    </form>

    {lateError ? (
      <p className="card text-sm text-amber-800">
        {t("Richieste in ritardo: per attivarle esegui in Supabase il file 08-richieste-in-ritardo.sql.")}
      </p>
    ) : (
      <LateForm
        minutes={(late?.late_request_minutes as number | null) ?? null}
        starts={slotStarts(slotSets[0]?.slots ?? [])}
        deadlineTime={time}
        daysBefore={before}
      />
    )}

    <ReminderForm minutes={(data?.reminder_minutes as number | null) ?? null} onlyMissing={data?.reminder_only_missing ?? true} />

    <SlotSetsForm sets={slotSets} />
    </>
  );
}
