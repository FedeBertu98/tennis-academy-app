import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { SURFACE_LABEL, type Court } from "@/lib/types";
import { addCourt, updateCourt } from "./actions";

export default function CampiPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold"><T k="Campi" /></h1>
        <p className="text-sm text-stone-600">
          <T k="I campi attivi compaiono nella griglia dell'orario. Ogni giorno usi solo quelli in cui crei delle sessioni." />
        </p>
      </div>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireRole("admin");
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from("courts")
    .select("id, name, surface, active, sort_order")
    .order("sort_order")
    .order("id")
    .returns<Court[]>();
  const courts = data ?? [];

  return (
    <div className="space-y-4">
      <div className="card space-y-2">
        {courts.length === 0 && <p className="text-sm text-stone-500">{t("Nessun campo: aggiungi il primo qui sotto.")}</p>}
        {courts.map((c) => (
          <form key={c.id} action={updateCourt} className="flex flex-wrap items-center gap-2 border-b border-stone-100 pb-2 text-sm last:border-0">
            <input type="hidden" name="id" value={c.id} />
            <input name="sort_order" type="number" defaultValue={c.sort_order} className="input w-16 py-1" title={t("Ordine")} />
            <input name="name" defaultValue={c.name} className="input w-40 py-1" required />
            <select name="surface" defaultValue={c.surface} className="input w-auto py-1">
              <option value="terra_rossa">{t(SURFACE_LABEL.terra_rossa)}</option>
              <option value="cemento">{t(SURFACE_LABEL.cemento)}</option>
            </select>
            <label className="flex items-center gap-1">
              <input type="checkbox" name="active" defaultChecked={c.active} /> {t("attivo")}
            </label>
            <button className="btn-secondary py-1">{t("Salva")}</button>
          </form>
        ))}
      </div>

      <form action={addCourt} className="card flex flex-wrap items-end gap-2 text-sm">
        <div>
          <label className="label" htmlFor="name">{t("Nuovo campo")}</label>
          <input id="name" name="name" className="input py-1" placeholder={`${t("Campo")} ${courts.length + 1}`} required />
        </div>
        <select name="surface" className="input w-auto py-1" defaultValue="terra_rossa">
          <option value="terra_rossa">{t(SURFACE_LABEL.terra_rossa)}</option>
          <option value="cemento">{t(SURFACE_LABEL.cemento)}</option>
        </select>
        <button className="btn py-1.5">{t("Aggiungi")}</button>
      </form>
    </div>
  );
}
