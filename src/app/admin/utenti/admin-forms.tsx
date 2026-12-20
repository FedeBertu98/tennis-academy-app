"use client";

import { useActionState, useState } from "react";
import { adminCreateUser, adminSetPassword, type AdminState } from "./actions";
import { FITP_RANKINGS } from "@/lib/ranking";
import type { RankingType } from "@/lib/types";

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const arr = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

function Feedback({ state }: { state: AdminState }) {
  if (state.error) return <p className="text-sm text-red-700">{state.error}</p>;
  if (state.ok) return <p className="rounded-lg bg-green-50 p-2 text-sm text-green-900 select-all">{state.ok}</p>;
  return null;
}

export function CreateUserForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(adminCreateUser, {});
  const [type, setType] = useState<RankingType>("nc");
  const [pwd, setPwd] = useState(randomPassword);

  return (
    <form action={action} className="card space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="first_name">Nome</label>
          <input id="first_name" name="first_name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="last_name">Cognome</label>
          <input id="last_name" name="last_name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="email">Email (servirà per accedere)</label>
          <input id="email" name="email" type="email" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password temporanea</label>
          <div className="flex gap-1">
            <input id="password" name="password" className="input font-mono" value={pwd} onChange={(e) => setPwd(e.target.value)} minLength={8} required />
            <button type="button" className="btn-secondary px-2" title="Genera" onClick={() => setPwd(randomPassword())}>↻</button>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="role">Ruolo</label>
          <select id="role" name="role" className="input" defaultValue="athlete">
            <option value="athlete">Atleta</option>
            <option value="coach">Allenatore</option>
            <option value="admin">Amministratore</option>
          </select>
        </div>
        <div>
          <span className="label">Sesso</span>
          <div className="flex gap-4 pt-2 text-sm">
            <label className="flex items-center gap-1.5"><input type="radio" name="sex" value="M" /> Maschile</label>
            <label className="flex items-center gap-1.5"><input type="radio" name="sex" value="F" /> Femminile</label>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="birth_date">Data di nascita (facoltativa)</label>
          <input id="birth_date" name="birth_date" type="date" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="phone">Telefono (facoltativo)</label>
          <input id="phone" name="phone" type="tel" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="ranking_type">Classifica</label>
          <select id="ranking_type" name="ranking_type" className="input" value={type} onChange={(e) => setType(e.target.value as RankingType)}>
            <option value="nc">Non classificato</option>
            <option value="fitp">FITP</option>
            <option value="internazionale">Internazionale</option>
          </select>
        </div>
        <div>
          {type === "fitp" && (
            <>
              <label className="label" htmlFor="ranking_fitp">Classifica FITP</label>
              <select id="ranking_fitp" name="ranking_fitp" className="input" required defaultValue="">
                <option value="" disabled>Scegli…</option>
                {FITP_RANKINGS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </>
          )}
          {type === "internazionale" && (
            <>
              <label className="label" htmlFor="ranking_int">Classifica internazionale</label>
              <input id="ranking_int" name="ranking_int" className="input" placeholder="es. ATP 450" required />
            </>
          )}
        </div>
      </div>
      <Feedback state={state} />
      <button className="btn" disabled={pending}>{pending ? "Creazione…" : "Crea account"}</button>
    </form>
  );
}

export function SetPasswordForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(adminSetPassword, {});
  const [pwd, setPwd] = useState(randomPassword);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Imposta una password temporanea</h2>
      <p className="text-sm text-stone-600">Utile se l&apos;utente l&apos;ha dimenticata e non riceve l&apos;email.</p>
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-1">
        <input name="password" className="input font-mono" value={pwd} onChange={(e) => setPwd(e.target.value)} minLength={8} required />
        <button type="button" className="btn-secondary px-2" title="Genera" onClick={() => setPwd(randomPassword())}>↻</button>
      </div>
      <Feedback state={state} />
      <button className="btn" disabled={pending}>Imposta password</button>
    </form>
  );
}
