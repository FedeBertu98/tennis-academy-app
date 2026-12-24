"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useT } from "@/components/lang";
import { confirmLink, type ConfirmState } from "./actions";
import type { LinkType } from "./link-type";

export function ConfirmForm({ tokenHash, type }: { tokenHash: string; type: LinkType }) {
  const t = useT();
  const [state, action, pending] = useActionState<ConfirmState, FormData>(confirmLink, {});
  if (state.invalid) return <InvalidLink />;

  const recovery = type === "recovery";
  return (
    <>
      <h1 className="text-xl font-semibold">{t(recovery ? "Scegli una nuova password" : "Conferma il tuo account")}</h1>
      <form action={action} className="card space-y-4">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <p className="text-sm">
          {t(
            recovery
              ? "Tocca il pulsante per continuare e scegliere la nuova password."
              : "Tocca il pulsante per attivare il tuo account.",
          )}
        </p>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>
          {t(pending ? "Attendi…" : recovery ? "Continua" : "Conferma account")}
        </button>
      </form>
    </>
  );
}

export function InvalidLink() {
  const t = useT();
  return (
    <>
      <h1 className="text-xl font-semibold">{t("Link non valido")}</h1>
      <div className="card space-y-3 text-sm">
        <p>{t("Questo link è scaduto o è già stato usato.")}</p>
        <p>{t("Se hai già confermato l'account, accedi con email e password. Se non l'hai ancora confermato, prova ad accedere e potrai chiedere una nuova email.")}</p>
        <Link href="/login" className="btn w-full">{t("Accedi")}</Link>
        <Link href="/password-dimenticata" className="block text-center text-brand-800 underline">
          {t("Password dimenticata?")}
        </Link>
      </div>
    </>
  );
}
