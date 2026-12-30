"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useT } from "@/components/lang";
import { LanguageSwitch } from "@/components/language-switch";
import { signIn, signUp, type AuthState } from "./actions";
import { ResendForm } from "./resend-form";
import { ROLE_LABEL, type RequestableRole } from "@/lib/types";

const SIGNUP_ROLES: ("athlete" | RequestableRole)[] = ["athlete", "coach", "trainer"];

export default function LoginPage() {
  const t = useT();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<(typeof SIGNUP_ROLES)[number]>("athlete");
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
          <div role="group" aria-labelledby="signup-role">
            <span id="signup-role" className="label">{t("Mi registro come")}</span>
            <input type="hidden" name="role" value={role} />
            <div className="flex flex-wrap gap-2">
              {SIGNUP_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={role === r}
                  onClick={() => setRole(r)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${
                    role === r ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white hover:bg-stone-100"
                  }`}
                >
                  {t(ROLE_LABEL[r])}
                </button>
              ))}
            </div>
            {role !== "athlete" && (
              <p className="mt-2 text-sm text-stone-600">
                {t("Un amministratore dovrà approvare la richiesta prima che tu possa usare l'app.")}
              </p>
            )}
          </div>
        )}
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
        {mode === "signup" && (
          <p className="text-center text-sm text-stone-600">
            {t("Prima di registrarti, leggi come usiamo i tuoi dati nell'informativa privacy qui sotto.")}
          </p>
        )}
      </form>

      {state.toConfirm && state.email && <ResendForm key={state.email} email={state.email} />}

      <Link href="/privacy" className="mt-6 block text-center text-sm text-brand-800 underline">
        {t("Informativa privacy")}
      </Link>
      <div className="mt-4 flex justify-center">
        <LanguageSwitch />
      </div>
    </div>
  );
}
