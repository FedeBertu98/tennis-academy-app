"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang";
import type { CoachChoice } from "@/lib/preferred-coaches";
import { savePreferredCoaches } from "./actions";
import { Feedback } from "./feedback";

/** Allenatori preferiti di un atleta: li vedono e li scelgono solo gli admin. */
export function PreferredCoachesForm({ id, coaches }: { id: string; coaches: CoachChoice[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePreferredCoaches, {});
  return (
    // la key rimette le spunte com'è salvato: dopo un'azione React svuota i campi ai valori iniziali
    <form key={coaches.filter((c) => c.preferred).map((c) => c.id).join()} action={action} className="card space-y-3">
      <div>
        <h2 className="font-semibold">{t("Allenatori preferiti")}</h2>
        <p className="text-sm text-stone-600">
          {t("Spunta gli allenatori più adatti a questo atleta, anche più di uno. Li vedono solo gli amministratori: né l'atleta né gli allenatori.")}
        </p>
      </div>
      <input type="hidden" name="id" value={id} />
      {coaches.length === 0 ? (
        <p className="text-sm text-stone-600">{t("Non ci sono ancora allenatori.")}</p>
      ) : (
        <>
          <ul className="grid gap-x-4 sm:grid-cols-2">
            {coaches.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                  <input type="checkbox" name="coaches" value={c.id} defaultChecked={c.preferred} className="h-5 w-5 shrink-0" />
                  <span>
                    {c.name}
                    {c.inactive && <span className="text-stone-600"> ({t("Disattivato")})</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva preferiti")}</button>
        </>
      )}
      <Feedback state={state} />
    </form>
  );
}
