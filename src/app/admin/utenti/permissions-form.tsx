"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang";
import { PERMISSION_HELP, PERMISSION_LABEL, PERMISSIONS, type Permission } from "@/lib/permissions";
import { savePermissions } from "./actions";
import { Feedback } from "./feedback";

/** Funzioni da admin che si possono dare a un allenatore o a un preparatore, una per una. */
export function PermissionsForm({ id, permissions }: { id: string; permissions: Permission[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePermissions, {});
  return (
    // la key rimette le spunte com'è salvato: dopo un'azione React svuota i campi ai valori iniziali
    <form key={permissions.join()} action={action} className="card space-y-3">
      <div>
        <h2 className="font-semibold">{t("Permessi")}</h2>
        <p className="text-sm text-stone-600">
          {t("Spunta le funzioni da amministratore che vuoi dare a questa persona. Le sue pagine di sempre restano. Utenti, permessi e impostazioni generali restano solo agli amministratori.")}
        </p>
      </div>
      <input type="hidden" name="id" value={id} />
      <ul className="divide-y divide-stone-100">
        {PERMISSIONS.map((p) => (
          <li key={p}>
            <label className="flex cursor-pointer items-start gap-3 py-2.5 text-sm">
              <input type="checkbox" name="permissions" value={p} defaultChecked={permissions.includes(p)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span>
                <span className="font-medium">{t(PERMISSION_LABEL[p])}</span>
                <span className="block text-stone-600">{t(PERMISSION_HELP[p])}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : "Salva permessi")}</button>
      <Feedback state={state} />
    </form>
  );
}
