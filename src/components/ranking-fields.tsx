"use client";

import { FITP_RANKINGS } from "@/lib/ranking";
import type { Profile } from "@/lib/types";
import { useT } from "./lang";

/** Classifica italiana, internazionale e UTR: tutte facoltative. */
export function RankingFields({ profile }: { profile?: Pick<Profile, "ranking_fitp" | "ranking_int" | "utr"> }) {
  const t = useT();
  return (
    <>
      <div>
        <label className="label" htmlFor="ranking_fitp">{t("Classifica italiana (FITP)")}</label>
        {/* key: dopo il salvataggio il menu tornerebbe al valore di prima, così riparte da quello nuovo */}
        <select
          key={profile?.ranking_fitp}
          id="ranking_fitp"
          name="ranking_fitp"
          className="input"
          defaultValue={profile?.ranking_fitp ?? ""}
        >
          <option value="">{t("Non classificato")}</option>
          {FITP_RANKINGS.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="ranking_int">{t("Classifica internazionale (facoltativa)")}</label>
        <input
          id="ranking_int"
          name="ranking_int"
          className="input"
          maxLength={40}
          placeholder={t("es. ATP 450, WTA 300, ITF Junior 120")}
          defaultValue={profile?.ranking_int ?? ""}
        />
      </div>
      <div>
        <label className="label" htmlFor="utr">{t("UTR (facoltativo)")}</label>
        {/* testo e non numero: sulla tastiera italiana il decimale è la virgola */}
        <input
          id="utr"
          name="utr"
          inputMode="decimal"
          className="input"
          maxLength={5}
          placeholder={t("es. 8.25")}
          defaultValue={profile?.utr?.toFixed(2) ?? ""}
        />
      </div>
    </>
  );
}
