"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestReset, type ResetState } from "./actions";

export default function PasswordDimenticataPage() {
  const [state, action, pending] = useActionState<ResetState, FormData>(requestReset, {});
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Password dimenticata</h1>
      {state.ok ? (
        <div className="card text-sm">
          Se l&apos;email è registrata, ti abbiamo inviato un link per scegliere una nuova password. Controlla
          anche lo spam. Se non arriva, chiedi allo staff di impostarti una password temporanea.
        </div>
      ) : (
        <form action={action} className="card space-y-3">
          <div>
            <label className="label" htmlFor="email">La tua email</label>
            <input id="email" name="email" type="email" required className="input" autoComplete="email" />
          </div>
          {state.error && <p className="text-sm text-red-700">{state.error}</p>}
          <button className="btn w-full" disabled={pending}>{pending ? "Invio…" : "Inviami il link"}</button>
        </form>
      )}
      <Link href="/login" className="block text-center text-sm text-brand-800 underline">Torna al login</Link>
    </div>
  );
}
