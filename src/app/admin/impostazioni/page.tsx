import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveScheduleSettings, saveSettings } from "../actions";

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
    .select("deadline_time, days_before, standard_starts, session_minutes")
    .eq("id", 1)
    .single();
  const time = (data?.deadline_time ?? "20:00").slice(0, 5);
  const before = data?.days_before ?? 1;

  return (
    <>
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

    <form action={saveScheduleSettings} className="card space-y-4">
      <div>
        <h2 className="font-semibold">Fasce standard dell&apos;orario</h2>
        <p className="text-sm text-stone-600">
          Usate dal pulsante &quot;＋ Fasce standard&quot; nella pagina Orario, che crea queste sessioni su
          tutti i campi attivi.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <div className="min-w-64 flex-1">
          <label className="label" htmlFor="standard_starts">Orari di inizio (separati da virgola)</label>
          <input
            id="standard_starts"
            name="standard_starts"
            className="input"
            defaultValue={((data?.standard_starts as string[] | undefined) ?? []).join(", ")}
            placeholder="09:00, 11:00, 14:00, 15:30, 17:00, 18:30"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="session_minutes">Durata (minuti)</label>
          <input
            id="session_minutes"
            name="session_minutes"
            type="number"
            min={15}
            max={300}
            step={5}
            className="input w-28"
            defaultValue={data?.session_minutes ?? 90}
            required
          />
        </div>
        <button className="btn">Salva</button>
      </div>
    </form>
    </>
  );
}
