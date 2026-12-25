"use client";

import { useActionState } from "react";
import Link from "next/link";
import { updateProfile, type ProfileState } from "./actions";
import { SEX_LABEL, type Profile } from "@/lib/types";
import { useT } from "@/components/lang";
import { RankingFields } from "@/components/ranking-fields";

type Action = (state: ProfileState, formData: FormData) => Promise<ProfileState>;

export function ProfileForm({
  profile,
  action: serverAction = updateProfile,
  forAdmin = false,
}: {
  profile: Profile;
  action?: Action;
  forAdmin?: boolean;
}) {
  const t = useT();
  const [state, action, pending] = useActionState<ProfileState, FormData>(serverAction, {});
  const sexRequired = profile.role === "athlete" && !forAdmin;

  return (
    <form action={action} className="card space-y-4">
      {forAdmin && <input type="hidden" name="id" value={profile.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="first_name">{t("Nome")}</label>
          <input id="first_name" name="first_name" className="input" required defaultValue={profile.first_name} />
        </div>
        <div>
          <label className="label" htmlFor="last_name">{t("Cognome")}</label>
          <input id="last_name" name="last_name" className="input" required defaultValue={profile.last_name} />
        </div>
        <div>
          <label className="label" htmlFor="birth_date">{t("Data di nascita")}</label>
          <input id="birth_date" name="birth_date" type="date" className="input" required={!forAdmin && profile.role === "athlete"} defaultValue={profile.birth_date ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="phone">{t("Telefono")}</label>
          <input id="phone" name="phone" type="tel" className="input" defaultValue={profile.phone ?? ""} />
        </div>
      </div>

      <fieldset>
        <legend className="label">{t(sexRequired ? "Sesso" : "Sesso (facoltativo)")}</legend>
        <div className="flex gap-4 text-sm">
          {(["M", "F"] as const).map((v) => (
            <label key={v} className="flex items-center gap-1.5">
              <input type="radio" name="sex" value={v} defaultChecked={profile.sex === v} required={sexRequired} />
              {t(SEX_LABEL[v])}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <RankingFields profile={profile} />
      </div>

      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-brand-800">
          {t("Profilo salvato.")}{" "}
          {profile.role === "athlete" && !forAdmin && (
            <Link href="/presenze" className="font-medium underline">{t("Vai alle presenze")}</Link>
          )}
        </p>
      )}

      <button className="btn" disabled={pending}>{t(pending ? "Salvataggio…" : "Salva")}</button>
    </form>
  );
}
