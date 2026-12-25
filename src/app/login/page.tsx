"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useT } from "@/components/lang";
import { LanguageSwitch } from "@/components/language-switch";
import { signIn, signUp, type AuthState } from "./actions";
import { ResendForm } from "./resend-form";

export default function LoginPage() {
  const t = useT();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginState, loginAction, loginPending] = useActionState<AuthState, FormData>(signIn, {});
  const [signupState, signupAction, signupPending] = useActionState<AuthState, FormData>(signUp, {});
  const state = mode === "login" ? loginState : signupState;
  const pending = mode === "login" ? loginPending : signupPending;

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-4 grid grid-cols-2 rounded-lg bg-stone-200 p-1 text-sm">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-md py-2 font-medium ${mode === m ? "bg-white shadow-sm" : "text-stone-600"}`}
          >
            {t(m === "login" ? "Accedi" : "Registrati")}
          </button>
        ))}
      </div>

      <form
        key={mode}
        action={mode === "login" ? loginAction : signupAction}
        className="card space-y-4"
      >
        {mode === "signup" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="first_name">{t("Nome")}</label>
              <input id="first_name" name="first_name" className="input" required autoComplete="given-name" />
            </div>
            <div>
              <label className="label" htmlFor="last_name">{t("Cognome")}</label>
              <input id="last_name" name="last_name" className="input" required autoComplete="family-name" />
            </div>
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            required
            autoComplete="email"
            defaultValue={state.email}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            required
            minLength={6}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </div>

        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state.message && <p className="text-sm text-brand-800">{state.message}</p>}

        <button className="btn w-full" disabled={pending}>
          {t(pending ? "Attendi…" : mode === "login" ? "Accedi" : "Crea account")}
        </button>
        {(mode === "login" || state.error) && (
          <Link href="/password-dimenticata" className="block text-center text-sm text-brand-800 underline">
            {t("Password dimenticata?")}
          </Link>
        )}
      </form>

      {state.toConfirm && state.email && <ResendForm key={state.email} email={state.email} />}

      <div className="mt-6 flex justify-center">
        <LanguageSwitch />
      </div>
    </div>
  );
}
