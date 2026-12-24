"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang";
import { resendConfirmation, type ResendState } from "./actions";

export function ResendForm({ email }: { email: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<ResendState, FormData>(resendConfirmation, {});
  return (
    <form action={action} className="card mt-4 space-y-3 text-sm">
      <input type="hidden" name="email" value={email} />
      <p>{t("Non trovi l'email di conferma? Controlla anche lo spam oppure fattela rimandare.")}</p>
      {state.error && <p className="text-red-700">{state.error}</p>}
      {state.ok && <p className="text-brand-800">{t("Email inviata di nuovo ✓")}</p>}
      <button className="btn-secondary w-full" disabled={pending}>
        {t(pending ? "Invio…" : "Invia di nuovo l'email")}
      </button>
    </form>
  );
}
