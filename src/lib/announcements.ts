import type { Key } from "./i18n";
import type { Role } from "./types";

export const BUCKET = "comunicazioni";
export const MAX_FILE_MB = 20;
export const MAX_FILES = 10;

export type Attachment = { path: string; name: string; size: number; type: string };
export type Audience = "all" | "athletes" | "coaches" | "trainers" | "users";
export const AUDIENCES: Audience[] = ["all", "athletes", "coaches", "trainers", "users"];
export const AUDIENCE_LABEL: Record<Audience, Key> = {
  all: "Tutti gli utenti",
  athletes: "Solo atleti",
  coaches: "Solo allenatori",
  trainers: "Solo preparatori",
  users: "Persone scelte",
};
/** Persona selezionabile come destinatario. */
export type Person = { id: string; name: string; role: Role };

export type Announcement = {
  id: number;
  title: string;
  body: string;
  attachments: Attachment[];
  created_at: string;
  audience: Audience;
  /** id delle persone scelte, se audience è "users" */
  recipients: string[];
  /** chi l'ha scritta; null se il suo account è stato eliminato */
  created_by: string | null;
};

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Immagini che tutti i browser sanno mostrare (le altre si aprono come file). */
export function isPreviewable(a: Attachment) {
  return ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(a.type);
}
