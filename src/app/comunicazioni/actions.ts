"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AUDIENCES, BUCKET, MAX_FILE_MB, MAX_FILES, type Attachment, type Audience } from "@/lib/announcements";
import { requirePermission } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { inactiveIds } from "@/lib/inactive";
import { notifyUsers } from "@/lib/notify-users";
import { createClient } from "@/lib/supabase/server";

/**
 * Indirizzi temporanei su cui il browser carica i file direttamente nell'archivio:
 * passando dal server dell'app si supererebbe il limite di dimensione di Vercel.
 */
export async function prepareUploads(
  files: { name: string; size: number }[],
): Promise<{ error: string } | { uploads: { path: string; url: string }[] }> {
  const t = await getT();
  await requirePermission("announcements");
  if (files.length > MAX_FILES) return { error: t("Puoi allegare al massimo {n} file.", { n: MAX_FILES }) };
  const big = files.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
  if (big) return { error: t("{name} supera i {n} MB.", { name: big.name, n: MAX_FILE_MB }) };

  const supabase = await createClient();
  const uploads: { path: string; url: string }[] = [];
  for (const f of files) {
    const path = `${randomUUID()}/${safeName(f.name)}`;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error) return { error: t("Caricamento non riuscito: {error}", { error: error.message }) };
    uploads.push({ path, url: data.signedUrl });
  }
  return { uploads };
}

/** L'archivio accetta solo alcuni caratteri; il nome originale resta salvato nella comunicazione. */
function safeName(name: string) {
  const clean = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w.-]+/g, "-")
    .slice(-100);
  return /\w/.test(clean) ? clean : "file";
}

export type AnnouncementInput = {
  id?: number;
  title: string;
  body: string;
  attachments: Attachment[];
  audience: Audience;
  recipients: string[];
  notify: boolean;
};

/** Pubblica una nuova comunicazione, o ne modifica una esistente se c'è l'id. */
export async function saveAnnouncement(input: AnnouncementInput): Promise<{ error?: string; ok?: string }> {
  const t = await getT();
  const me = await requirePermission("announcements");
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) return { error: t("Scrivi un titolo.") };
  if (title.length > 150 || body.length > 10000) return { error: t("Il testo è troppo lungo.") };
  if (input.attachments.length > MAX_FILES) return { error: t("Puoi allegare al massimo {n} file.", { n: MAX_FILES }) };
  const { audience } = input;
  if (!AUDIENCES.includes(audience)) return { error: t("Scegli i destinatari.") };
  const recipients = audience === "users" ? [...new Set(input.recipients)] : [];
  if (audience === "users" && !recipients.length) return { error: t("Scegli almeno una persona.") };
  const attachments = input.attachments.map(({ path, name, size, type }) => ({ path, name, size, type }));

  const supabase = await createClient();
  let removed: string[] = [];
  if (input.id) {
    const { data: old } = await supabase.from("announcements").select("attachments").eq("id", input.id).maybeSingle();
    const { data, error } = await supabase
      .from("announcements")
      .update({ title, body, attachments, audience, recipients })
      .eq("id", input.id)
      .select("id");
    if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
    if (!data.length) return { error: t("Questa comunicazione non esiste più.") };
    const kept = new Set(attachments.map((a) => a.path));
    removed = ((old?.attachments ?? []) as Attachment[]).map((a) => a.path).filter((p) => !kept.has(p));
  } else {
    const { error } = await supabase.from("announcements").insert({ title, body, attachments, audience, recipients });
    if (error) return { error: t("Non salvato: {error}", { error: error.message }) };
  }
  if (removed.length) await supabase.storage.from(BUCKET).remove(removed);
  revalidatePath("/comunicazioni");

  const saved = t(input.id ? "Modifiche salvate" : "Comunicazione pubblicata");
  if (!input.notify) return { ok: saved };
  const [{ data: people }, off] = await Promise.all([supabase.from("profiles").select("id, role"), inactiveIds(supabase)]);
  const ids = (people ?? [])
    .filter(
      (p) =>
        (audience === "all" && p.role !== "pending") ||
        (audience === "athletes" && p.role === "athlete") ||
        (audience === "coaches" && p.role === "coach") ||
        (audience === "trainers" && p.role === "trainer") ||
        (audience === "users" && recipients.includes(p.id)),
    )
    .map((p) => p.id as string)
    .filter((id) => id !== me.id && !off.has(id));
  const text = body.replace(/\s+/g, " ");
  const sent = await notifyUsers(ids, (t) => ({
    title: `📣 ${title}`,
    body: text ? (text.length > 140 ? `${text.slice(0, 139)}…` : text) : t("Nuova comunicazione dall'academy"),
    url: "/comunicazioni",
    ttl: 60 * 60 * 24 * 3,
  }));
  return { ok: `${saved}. ${t("Dispositivi avvisati: {n}", { n: sent })}` };
}

export async function deleteAnnouncement(formData: FormData) {
  await requirePermission("announcements");
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("announcements").delete().eq("id", id).select("attachments").maybeSingle();
  const paths = ((data?.attachments ?? []) as Attachment[]).map((a) => a.path);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  revalidatePath("/comunicazioni");
}

/** Segna come lette le comunicazioni fino a quella più recente mostrata. */
export async function markSeen(until: string) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return;
  await supabase.from("profiles").update({ announcements_seen_at: until }).eq("id", auth.claims.sub);
  revalidatePath("/", "layout"); // aggiorna il numero nel menu
}
