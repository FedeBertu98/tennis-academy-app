import type { Key } from "./i18n";
import { FITP_RANKINGS } from "./ranking";
import type { Sex } from "./types";

export type ProfileValues = {
  first_name: string;
  last_name: string;
  phone: string | null;
  birth_date: string | null;
  sex: Sex | null;
  ranking_fitp: string | null;
  ranking_int: string | null;
};

/** Legge e valida i campi del profilo da un form. `strict` = dati obbligatori per un atleta. */
export function parseProfileForm(formData: FormData, strict: boolean): { error: Key } | { values: ProfileValues } {
  const first_name = String(formData.get("first_name") ?? "").trim();
  const last_name = String(formData.get("last_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const birth_date = String(formData.get("birth_date") ?? "") || null;
  const sexRaw = String(formData.get("sex") ?? "");
  const sex = sexRaw === "M" || sexRaw === "F" ? sexRaw : null;
  const ranking_fitp = String(formData.get("ranking_fitp") ?? "") || null;
  const ranking_int = String(formData.get("ranking_int") ?? "").trim() || null;

  if (!first_name || !last_name) return { error: "Nome e cognome sono obbligatori." };
  if (strict && !birth_date) return { error: "Inserisci la data di nascita." };
  if (strict && !sex) return { error: "Indica il sesso (serve per i livelli di gioco)." };
  if (ranking_fitp && !FITP_RANKINGS.includes(ranking_fitp)) return { error: "Scegli la classifica FITP." };

  return { values: { first_name, last_name, phone, birth_date, sex, ranking_fitp, ranking_int } };
}
