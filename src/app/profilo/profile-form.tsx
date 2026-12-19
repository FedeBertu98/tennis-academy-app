"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { updateProfile, type ProfileState } from "./actions";
import { FITP_RANKINGS } from "@/lib/ranking";
import { SURFACES, SURFACE_LABEL, type Profile, type RankingType } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  const [type, setType] = useState<RankingType>(profile.ranking_type);

  return (
    <form action={action} className="card space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="first_name">Nome</label>
          <input id="first_name" name="first_name" className="input" required defaultValue={profile.first_name} />
        </div>
        <div>
          <label className="label" htmlFor="last_name">Cognome</label>
          <input id="last_name" name="last_name" className="input" required defaultValue={profile.last_name} />
        </div>
        <div>
          <label className="label" htmlFor="birth_date">Data di nascita</label>
          <input id="birth_date" name="birth_date" type="date" className="input" required defaultValue={profile.birth_date ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="phone">Telefono</label>
          <input id="phone" name="phone" type="tel" className="input" defaultValue={profile.phone ?? ""} />
        </div>
      </div>

      <fieldset>
        <legend className="label">Classifica</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["fitp", "FITP"],
              ["internazionale", "Internazionale"],
              ["nc", "Non classificato"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${type === value ? "border-green-700 bg-green-50 text-green-900" : "border-stone-300 bg-white"}`}
            >
              <input
                type="radio"
                name="ranking_type"
                value={value}
                checked={type === value}
                onChange={() => setType(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>

        {type === "fitp" && (
          <select
            name="ranking_fitp"
            className="input mt-3"
            defaultValue={profile.ranking_type === "fitp" ? (profile.ranking_value ?? "") : ""}
            required
          >
            <option value="" disabled>Scegli la classifica FITP</option>
            {FITP_RANKINGS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        )}
        {type === "internazionale" && (
          <input
            name="ranking_int"
            className="input mt-3"
            placeholder="es. ATP 450, WTA 300, ITF Junior 120"
            defaultValue={profile.ranking_type === "internazionale" ? (profile.ranking_value ?? "") : ""}
            required
          />
        )}
      </fieldset>

      <div>
        <label className="label" htmlFor="preferred_surface">Superficie preferita</label>
        <select id="preferred_surface" name="preferred_surface" className="input" defaultValue={profile.preferred_surface}>
          {SURFACES.map((s) => (
            <option key={s} value={s}>{SURFACE_LABEL[s]}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-stone-500">
          Viene proposta in automatico quando segni una presenza; puoi cambiarla volta per volta.
        </p>
      </div>

      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-green-800">
          Profilo salvato.{" "}
          {profile.role === "athlete" && (
            <Link href="/presenze" className="font-medium underline">Vai alle presenze</Link>
          )}
        </p>
      )}

      <button className="btn" disabled={pending}>{pending ? "Salvataggio…" : "Salva"}</button>
    </form>
  );
}
