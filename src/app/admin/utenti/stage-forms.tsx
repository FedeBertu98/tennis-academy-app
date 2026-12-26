"use client";

import { startTransition, useActionState } from "react";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import { stageSlotsKey, type Stage } from "@/lib/stage";
import { convertStage, saveStage, type AdminState } from "./actions";
import { Feedback } from "./feedback";

export function StageFields({ stage }: { stage?: Stage | null }) {
  const t = useT();
  return (
    <>
      <div>
        <label className="label" htmlFor="stage_from">{t("Arrivo")}</label>
        <input id="stage_from" name="stage_from" type="date" className="input" defaultValue={stage?.from} required />
      </div>
      <div>
        <label className="label" htmlFor="stage_to">{t("Partenza")}</label>
        <input id="stage_to" name="stage_to" type="date" className="input" defaultValue={stage?.to} required />
      </div>
      <div>
        <label className="label" htmlFor="stage_slots">{t("Si allena")}</label>
        <select id="stage_slots" name="stage_slots" className="input" defaultValue={stage?.slots.length === 1 ? stage.slots[0] : "entrambe"}>
          <option value="entrambe">{t("Mattina e pomeriggio")}</option>
          <option value="mattina">{t("Solo mattina")}</option>
          <option value="pomeriggio">{t("Solo pomeriggio")}</option>
        </select>
      </div>
    </>
  );
}

/** Date dello stage e conversione in atleta; per un atleta normale, la possibilità di metterlo in stage. */
export function StageCard({ id, stage, inactive }: { id: string; stage: Stage | null; inactive: boolean }) {
  const t = useT();
  const lang = useLang();
  const [saved, save, saving] = useActionState<AdminState, FormData>(saveStage, {});
  const [converted, convert, converting] = useActionState<AdminState, FormData>(convertStage, {});
  const short = (day: string) => formatDay(day, lang, { weekday: undefined, year: "numeric" });

  const form = (
    <form
      // non "action": con un errore React rimetterebbe le date di prima
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => save(formData));
      }}
      className="space-y-3"
    >
      <input type="hidden" name="id" value={id} />
      <div key={`${stage?.from}|${stage?.to}|${stage?.slots}`} className="grid gap-3 sm:grid-cols-2">
        <StageFields stage={stage} />
      </div>
      <p className="text-sm text-stone-600">
        {t("Le presenze dei giorni di allenamento tra queste date risultano già segnate. L'accesso si chiude da solo una settimana dopo la partenza.")}
      </p>
      <Feedback state={saved} />
      <button className={stage ? "btn-secondary" : "btn"} disabled={saving}>{t(saving ? "Salvataggio…" : "Salva stage")}</button>
    </form>
  );

  if (!stage)
    return (
      <div className="card space-y-3">
        <Feedback state={converted} />
        <details>
          <summary className="cursor-pointer font-semibold">{t("Metti in stage")}</summary>
          <div className="mt-3">{form}</div>
        </details>
      </div>
    );

  return (
    <div className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("Stage")}</h2>
        <p className="text-sm text-stone-600">
          {t("Dal {from} al {to}, {slots}.", { from: short(stage.from), to: short(stage.to), slots: t(stageSlotsKey(stage.slots)) })}{" "}
          {!inactive &&
            (stage.closes
              ? t("Può accedere fino al {day}.", { day: short(stage.closes) })
              : t("Riattivato a mano: l'accesso non si chiude da solo."))}
        </p>
      </div>
      {form}
      <form action={convert} className="space-y-2 border-t border-stone-100 pt-4">
        <input type="hidden" name="id" value={id} />
        <h3 className="font-semibold">{t("Resta in academy?")}</h3>
        <p className="text-sm text-stone-600">
          {t("Convertendolo in atleta l'accesso non scade più e da quel momento le presenze le segna da solo. Email, password, storico e presenze già segnate restano.")}
        </p>
        <Feedback state={converted} />
        <button className="btn" disabled={converting}>{t(converting ? "Salvataggio…" : "Converti in atleta")}</button>
      </form>
    </div>
  );
}
