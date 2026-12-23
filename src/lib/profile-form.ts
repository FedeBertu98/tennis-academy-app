import type { Key } from "./i18n";
import { FITP_RANKINGS } from "./ranking";
import type { RankingType, Sex } from "./types";

export type ProfileValues = {
  first_name: string;
  last_name: string;
  phone: string | null;
  birth_date: string | null;
  sex: Sex | null;
  ranking_type: RankingType;
  ranking_value: string | null;
};

/** Legge e valida i campi del profilo da un form. `strict` = dati obbligatori per un atleta. */
export function parseProfileForm(formData: FormData, strict: boolean): { error: Key } | { values: ProfileValues } {
  const first_name = String(formData.get("first_name") ?? "").trim();
  const last_name = String(formData.get("last_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const birth_date = String(formData.get("birth_date") ?? "") || null;
  const sexRaw = String(formData.get("sex") ?? "");
  const sex = sexRaw === "M" || sexRaw === "F" ? sexRaw : null;
  const ranking_type = String(formData.get("ranking_type") ?? "nc") as RankingType;
  let ranking_value: string | null = null;

  if (!first_name || !last_name) return { error: "Nome e cognome sono obbligatori." };
  if (strict && !birth_date) return { error: "Inserisci la data di nascita." };
  if (strict && !sex) return { error: "Indica il sesso (serve per i livelli di gioco)." };
  if (!["fitp", "internazionale", "nc"].includes(ranking_type)) return { error: "Tipo di classifica non valido." };

  if (ranking_type === "fitp") {
    ranking_value = String(formData.get("ranking_fitp") ?? "");
    if (!FITP_RANKINGS.includes(ranking_value)) return { error: "Scegli la classifica FITP." };
  } else if (ranking_type === "internazionale") {
    ranking_value = String(formData.get("ranking_int") ?? "").trim();
    if (!ranking_value)
      return { error: "Scrivi la classifica internazionale (es. ATP 450, WTA 300, ITF Junior 120)." };
  }
  return { values: { first_name, last_name, phone, birth_date, sex, ranking_type, ranking_value } };
}
