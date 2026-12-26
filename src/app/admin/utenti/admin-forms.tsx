"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { adminCreateUser, adminSetEmail, adminSetPassword, type AdminState } from "./actions";
import { ASSIGNABLE_ROLES, ROLE_LABEL, SEX_LABEL } from "@/lib/types";
import { useT } from "@/components/lang";
import { RankingFields } from "@/components/ranking-fields";
import { Feedback } from "./feedback";
import { StageFields } from "./stage-forms";

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const arr = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

export function CreateUserForm() {
  const t = useT();
  const form = useRef<HTMLFormElement>(null);
  const [pwd, setPwd] = useState(randomPassword);
  const [role, setRole] = useState("athlete");
  const [state, action, pending] = useActionState<AdminState, FormData>(async (previous, formData) => {
    const result = await adminCreateUser(previous, formData);
    if (result.ok) {
      form.current?.reset();
      setRole("athlete");
      setPwd(randomPassword());
    }
    return result;
  }, {});

  return (
    <form
      ref={form}
      // non "action": React svuoterebbe i campi anche quando c'è un errore da correggere
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => action(formData));
      }}
      className="card space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="first_name">{t("Nome")}</label>
          <input id="first_name" name="first_name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="last_name">{t("Cognome")}</label>
          <input id="last_name" name="last_name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="email">{t("Email (servirà per accedere)")}</label>
          <input id="email" name="email" type="email" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="password">{t("Password temporanea")}</label>
          <div className="flex gap-1">
            <input id="password" name="password" className="input font-mono" value={pwd} onChange={(e) => setPwd(e.target.value)} minLength={8} required />
            <button type="button" className="btn-secondary px-2" title={t("Genera")} onClick={() => setPwd(randomPassword())}>↻</button>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="role">{t("Ruolo")}</label>
          <select id="role" name="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>{t(ROLE_LABEL[r])}</option>
            ))}
            <option value="stage">{t("Atleta in stage")}</option>
          </select>
        </div>
        {role === "stage" && <StageFields />}
        <div>
          <span className="label">{t("Sesso")}</span>
          <div className="flex gap-4 pt-2 text-sm">
            <label className="flex items-center gap-1.5"><input type="radio" name="sex" value="M" /> {t(SEX_LABEL.M)}</label>
            <label className="flex items-center gap-1.5"><input type="radio" name="sex" value="F" /> {t(SEX_LABEL.F)}</label>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="birth_date">{t("Data di nascita (facoltativa)")}</label>
          <input id="birth_date" name="birth_date" type="date" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="phone">{t("Telefono (facoltativo)")}</label>
          <input id="phone" name="phone" type="tel" className="input" />
        </div>
        <RankingFields />
      </div>
      {role === "stage" && (
        <p className="text-sm text-stone-600">
          {t("Le presenze dei giorni di allenamento tra queste date risultano già segnate. L'accesso si chiude da solo una settimana dopo la partenza.")}
        </p>
      )}
      <Feedback state={state} />
      <button className="btn" disabled={pending}>{t(pending ? "Creazione…" : "Crea account")}</button>
    </form>
  );
}

export function SetPasswordForm({ id }: { id: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<AdminState, FormData>(adminSetPassword, {});
  const [pwd, setPwd] = useState(randomPassword);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">{t("Imposta una password temporanea")}</h2>
      <p className="text-sm text-stone-600">{t("Utile se l'utente l'ha dimenticata e non riceve l'email.")}</p>
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-1">
        <input name="password" className="input font-mono" value={pwd} onChange={(e) => setPwd(e.target.value)} minLength={8} required />
        <button type="button" className="btn-secondary px-2" title={t("Genera")} onClick={() => setPwd(randomPassword())}>↻</button>
      </div>
      <Feedback state={state} />
      <button className="btn" disabled={pending}>{t("Imposta password")}</button>
    </form>
  );
}

export function SetEmailForm({ id, email }: { id: string; email: string | null }) {
  const t = useT();
  const [state, action, pending] = useActionState<AdminState, FormData>(adminSetEmail, {});
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">{t("Cambia email")}</h2>
      <p className="text-sm text-stone-600">
        {t("Vale subito, senza conferma: controlla che sia scritta bene, perché l'utente la userà per accedere.")}
      </p>
      <input type="hidden" name="id" value={id} />
      <input key={email} name="email" type="email" aria-label={t("Nuova email")} className="input" defaultValue={email ?? ""} autoComplete="off" required />
      <Feedback state={state} />
      <button className="btn" disabled={pending}>{t(pending ? "Salvataggio…" : "Salva email")}</button>
    </form>
  );
}
