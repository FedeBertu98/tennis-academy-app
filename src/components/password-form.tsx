"use client";

import { useActionState } from "react";
import Link from "next/link";
import { changePassword, type PasswordState } from "@/app/profilo/actions";

export function PasswordForm({ title = "Cambia password", afterOk }: { title?: string; afterOk?: boolean }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, {});
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="password">Nuova password</label>
          <input id="password" name="password" type="password" minLength={8} required className="input" autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Ripeti password</label>
          <input id="confirm" name="confirm" type="password" minLength={8} required className="input" autoComplete="new-password" />
        </div>
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-brand-800">
          Password aggiornata ✓{" "}
          {afterOk && <Link href="/" className="font-medium underline">Vai all&apos;app</Link>}
        </p>
      )}
      <button className="btn" disabled={pending}>{pending ? "Salvataggio…" : "Salva password"}</button>
    </form>
  );
}
