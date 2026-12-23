"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { Key } from "@/lib/i18n";
import { useT } from "./lang";
import { changePassword, type PasswordState } from "@/app/profilo/actions";

export function PasswordForm({ title = "Cambia password", afterOk }: { title?: Key; afterOk?: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, {});
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">{t(title)}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="password">{t("Nuova password")}</label>
          <input id="password" name="password" type="password" minLength={8} required className="input" autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">{t("Ripeti password")}</label>
          <input id="confirm" name="confirm" type="password" minLength={8} required className="input" autoComplete="new-password" />
        </div>
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-brand-800">
          {t("Password aggiornata ✓")}{" "}
          {afterOk && <Link href="/" className="font-medium underline">{t("Vai all'app")}</Link>}
        </p>
      )}
      <button className="btn" disabled={pending}>{pending ? t("Salvataggio…") : t("Salva password")}</button>
    </form>
  );
}
