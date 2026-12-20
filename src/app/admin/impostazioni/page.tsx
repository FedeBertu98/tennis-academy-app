import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveReminder, saveScheduleSettings, saveSettings, saveWeeklySlots } from "../actions";

export default function ImpostazioniPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Impostazioni</h1>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("settings")
    .select("deadline_time, days_before, standard_slots, weekly_slots, reminder_minutes, reminder_only_missing")
    .eq("id", 1)
    .single();
  const time = (data?.deadline_time ?? "20:00").slice(0, 5);
  const before = data?.days_before ?? 1;

  const weekly = (data?.weekly_slots as Record<string, string[]> | undefined) ?? {};
  const DAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

  return (
    <>
    <form action={saveWeeklySlots} className="card space-y-4">
      <div>
        <h2 className="font-semibold">Giorni di allenamento</h2>
        <p className="text-sm text-stone-600">
          Nei giorni e nelle fasce non spuntate gli atleti non possono segnare la presenza e non compare il
          conto alla rovescia. Per un singolo giorno (festività, eventi) puoi fare un&apos;eccezione dalla
          pagina Disponibili.
        </p>
      </div>
      <table className="text-sm">
        <thead>
          <tr className="text-left text-stone-500">
            <th className="pr-6 font-medium" />
            <th className="px-3 font-medium">Mattina</th>
            <th className="px-3 font-medium">Pomeriggio</th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map((name, i) => {
            const d = String(i + 1);
            return (
              <tr key={d}>
                <td className="py-1 pr-6">{name}</td>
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
      <button className="btn">Salva giorni</button>
    </form>

    <form action={saveSettings} className="card space-y-4">
      <div>
        <h2 className="font-semibold">Scadenza per comunicare la presenza</h2>
        <p className="text-sm text-stone-600">
          Regola valida per tutti i giorni. Per un singolo giorno puoi cambiarla dalla pagina Disponibili.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <div>
          <label className="label" htmlFor="deadline_time">Entro le ore</label>
          <input id="deadline_time" name="deadline_time" type="time" className="input w-auto" defaultValue={time} required />
        </div>
        <div>
          <label className="label" htmlFor="days_before">del</label>
          <select id="days_before" name="days_before" className="input w-auto" defaultValue={String(before)}>
            <option value="0">giorno stesso</option>
            <option value="1">giorno prima</option>
            <option value="2">2 giorni prima</option>
            <option value="3">3 giorni prima</option>
          </select>
        </div>
        <button className="btn">Salva</button>
      </div>
    </form>

    <form action={saveReminder} className="card space-y-4">
      <div>
        <h2 className="font-semibold">Promemoria automatico</h2>
        <p className="text-sm text-stone-600">
          Una notifica agli atleti quando manca il tempo indicato alla scadenza delle presenze di ogni giorno di
          allenamento (arriva a chi ha attivato le notifiche).
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={data?.reminder_minutes != null} className="h-4 w-4" />
        Attiva il promemoria
      </label>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <div>
          <label className="label" htmlFor="hours">Ore prima</label>
          <input id="hours" name="hours" type="number" min={0} max={48} className="input w-24" defaultValue={Math.floor((data?.reminder_minutes ?? 120) / 60)} />
        </div>
        <div>
          <label className="label" htmlFor="minutes">Minuti</label>
          <select id="minutes" name="minutes" className="input w-24" defaultValue={String((data?.reminder_minutes ?? 120) % 60 - ((data?.reminder_minutes ?? 120) % 60) % 5)}>
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <span className="pb-2 text-stone-600">dalla scadenza</span>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="only_missing" defaultChecked={data?.reminder_only_missing ?? true} className="h-4 w-4" />
        Solo a chi non ha ancora segnato la presenza per quel giorno
      </label>
      <button className="btn">Salva promemoria</button>
    </form>

    <form action={saveScheduleSettings} className="card space-y-4">
      <div>
        <h2 className="font-semibold">Fasce standard dell&apos;orario</h2>
        <p className="text-sm text-stone-600">
          Ogni fascia ha il suo inizio e la sua fine, quindi puoi avere durate diverse (es. 2 ore al mattino e
          1h30 al pomeriggio). Il pulsante &quot;＋ Fasce standard&quot; nella pagina Orario le crea su tutti i
          campi attivi.
        </p>
      </div>
      <div className="text-sm">
        <label className="label" htmlFor="standard_slots">Fasce (inizio-fine, separate da virgola)</label>
        <input
          id="standard_slots"
          name="standard_slots"
          className="input font-mono"
          defaultValue={((data?.standard_slots as { start: string; end: string }[] | undefined) ?? [])
            .map((t) => `${t.start}-${t.end}`)
            .join(", ")}
          placeholder="09:00-11:00, 11:00-13:00, 14:00-15:30, 15:30-17:00, 17:00-18:30, 18:30-20:00"
          required
        />
        <p className="mt-1 text-xs text-stone-500">Esempio: 09:00-11:00, 11:00-13:00, 14:00-15:30, 15:30-17:00</p>
      </div>
      <button className="btn">Salva fasce</button>
    </form>
    </>
  );
}
