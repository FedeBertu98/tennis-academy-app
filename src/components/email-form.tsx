"use client";

import { useActionState } from "react";
import { useT } from "./lang";
import { changeEmail, type EmailState } from "@/app/profilo/actions";

export function EmailForm() {
  const t = useT();
  const [state, action, pending] = useActionState<EmailState, FormData>(changeEmail, {});
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">{t("Cambia email")}</h2>
      <p className="text-sm text-stone-600">
        {t("Ti mandiamo un link al nuovo indirizzo. Finché non lo confermi, continui ad accedere con l'email attuale.")}
      </p>
      <div>
        <label className="label" htmlFor="email">{t("Nuova email")}</label>
        <input id="email" name="email" type="email" required className="input" autoComplete="email" />
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.sentTo && (
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
          {t("Abbiamo inviato un link a {email}: aprilo per confermare. Controlla anche lo spam. Se l'indirizzo è sbagliato, ripeti il cambio con quello giusto.", { email: state.sentTo })}
        </p>
      )}
      <button className="btn" disabled={pending}>{t(pending ? "Invio…" : "Cambia email")}</button>
    </form>
  );
}
