"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useT } from "@/components/lang";
import { requestReset, type ResetState } from "./actions";

export default function PasswordDimenticataPage() {
  const t = useT();
  const [state, action, pending] = useActionState<ResetState, FormData>(requestReset, {});
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">{t("Password dimenticata")}</h1>
      {state.ok ? (
        <div className="card text-sm">
          {t("Se l'email è registrata, ti abbiamo inviato un link per scegliere una nuova password. Controlla anche lo spam. Se non arriva, chiedi allo staff di impostarti una password temporanea.")}
        </div>
      ) : (
        <form action={action} className="card space-y-3">
          <div>
            <label className="label" htmlFor="email">{t("La tua email")}</label>
            <input id="email" name="email" type="email" required className="input" autoComplete="email" />
          </div>
          {state.error && <p className="text-sm text-red-700">{state.error}</p>}
          <button className="btn w-full" disabled={pending}>{t(pending ? "Invio…" : "Inviami il link")}</button>
        </form>
      )}
      <Link href="/login" className="block text-center text-sm text-brand-800 underline">{t("Torna al login")}</Link>
    </div>
  );
}
