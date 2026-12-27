"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang";
import { AGE_GROUPS, RANKING_CATEGORIES } from "@/lib/coach-group-options";
import type { CoachGroups } from "@/lib/coach-groups";
import type { Key } from "@/lib/i18n";
import { saveCoachGroups } from "./actions";
import { Feedback } from "./feedback";

/** Categorie di età e classifiche più adatte a un allenatore: le vedono e le scelgono solo gli admin. */
export function CoachGroupsForm({ id, groups }: { id: string; groups: CoachGroups }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveCoachGroups, {});
  return (
    // la key rimette le spunte com'è salvato: dopo un'azione React svuota i campi ai valori iniziali
    <form key={[...groups.ages, "|", ...groups.rankings].join()} action={action} className="card space-y-3">
      <div>
        <h2 className="font-semibold">{t("Età e classifiche preferite")}</h2>
        <p className="text-sm text-stone-600">
          {t("Spunta gli atleti più adatti a questo allenatore. Lo vedono solo gli amministratori: né l'allenatore né gli atleti.")}
        </p>
      </div>
      <input type="hidden" name="id" value={id} />
      <Choices title={t("Categorie di età")} name="ages" options={AGE_GROUPS} chosen={groups.ages} />
      <Choices title={t("Categorie di classifica")} name="rankings" options={RANKING_CATEGORIES} chosen={groups.rankings} />
      <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva età e classifiche")}</button>
      <Feedback state={state} />
    </form>
  );
}

function Choices({ title, name, options, chosen }: { title: string; name: string; options: { id: string; label: Key }[]; chosen: string[] }) {
  const t = useT();
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{title}</legend>
      <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
        {options.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-3 py-2 text-sm">
            <input type="checkbox" name={name} value={o.id} defaultChecked={chosen.includes(o.id)} className="h-5 w-5 shrink-0" />
            {t(o.label)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
