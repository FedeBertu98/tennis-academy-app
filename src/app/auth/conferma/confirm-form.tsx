"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { Key } from "@/lib/i18n";
import { useT } from "@/components/lang";
import { confirmLink, type ConfirmState } from "./actions";
import type { LinkType } from "./link-type";

const TEXT = {
  email: { title: "Conferma il tuo account", body: "Tocca il pulsante per attivare il tuo account.", button: "Conferma account" },
  recovery: { title: "Scegli una nuova password", body: "Tocca il pulsante per continuare e scegliere la nuova password.", button: "Continua" },
  email_change: { title: "Conferma la nuova email", body: "Tocca il pulsante per usare questo indirizzo per accedere all'app.", button: "Conferma email" },
} as const satisfies Record<LinkType, Record<string, Key>>;

export function ConfirmForm({ tokenHash, type }: { tokenHash: string; type: LinkType }) {
  const t = useT();
  const [state, action, pending] = useActionState<ConfirmState, FormData>(confirmLink, {});
  if (state.invalid) return <InvalidLink type={type} />;

  const text = TEXT[type];
  return (
    <>
      <h1 className="text-xl font-semibold">{t(text.title)}</h1>
      <form action={action} className="card space-y-4">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <p className="text-sm">
          {t(text.body)}
        </p>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>
          {t(pending ? "Attendi…" : text.button)}
        </button>
      </form>
    </>
  );
}

export function InvalidLink({ type }: { type?: LinkType }) {
  const t = useT();
  return (
    <>
      <h1 className="text-xl font-semibold">{t("Link non valido")}</h1>
      <div className="card space-y-3 text-sm">
        <p>{t("Questo link è scaduto o è già stato usato.")}</p>
        <p>
          {t(
            type === "email_change"
              ? "Se hai già confermato la nuova email, accedi con quella. Altrimenti accedi con la vecchia e ripeti il cambio dal Profilo."
              : "Se hai già confermato l'account, accedi con email e password. Se non l'hai ancora confermato, prova ad accedere e potrai chiedere una nuova email.",
          )}
        </p>
        <Link href="/login" className="btn w-full">{t("Accedi")}</Link>
        <Link href="/password-dimenticata" className="block text-center text-brand-800 underline">
          {t("Password dimenticata?")}
        </Link>
      </div>
    </>
  );
}
