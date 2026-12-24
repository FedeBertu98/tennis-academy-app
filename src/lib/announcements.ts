export const BUCKET = "comunicazioni";
export const MAX_FILE_MB = 20;
export const MAX_FILES = 10;

export type Attachment = { path: string; name: string; size: number; type: string };
export type Announcement = {
  id: number;
  title: string;
  body: string;
  attachments: Attachment[];
  created_at: string;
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
