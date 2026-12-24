"use client";

import { useRef, useState } from "react";
import { useT } from "@/components/lang";
import { MAX_FILE_MB, MAX_FILES, fileSize, type Announcement, type Attachment } from "@/lib/announcements";
import { prepareUploads, saveAnnouncement } from "./actions";

export function NewAnnouncement() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  if (open)
    return (
      <div className="card">
        <AnnouncementForm
          onClose={(ok) => {
            setOpen(false);
            setDone(ok ?? null);
          }}
        />
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn" onClick={() => setOpen(true)}>＋ {t("Nuova comunicazione")}</button>
      {done && <span className="text-sm text-emerald-700" role="status">✓ {done}</span>}
    </div>
  );
}

/** Pulsanti dell'admin sotto una comunicazione; "children" è il pulsante Elimina. */
export function EditAnnouncement({ item, children }: { item: Announcement; children: React.ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  if (open)
    return (
      <div className="border-t border-stone-200 pt-3">
        <AnnouncementForm
          item={item}
          onClose={(ok) => {
            setOpen(false);
            setDone(ok ?? null);
          }}
        />
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-stone-100 pt-2 text-sm">
      <button type="button" className="underline" onClick={() => setOpen(true)}>{t("Modifica")}</button>
      {children}
      {done && <span className="text-emerald-700" role="status">✓ {done}</span>}
    </div>
  );
}

function AnnouncementForm({ item, onClose }: { item?: Announcement; onClose: (ok?: string) => void }) {
  const t = useT();
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [kept, setKept] = useState<Attachment[]>(item?.attachments ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [notify, setNotify] = useState(!item);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const id = item ? `c${item.id}` : "nuova";

  function addFiles(list: FileList | null) {
    const picked = [...(list ?? [])];
    if (picker.current) picker.current.value = ""; // permette di riscegliere lo stesso file
    const big = picked.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    const ok = picked.filter((f) => f !== big && f.size <= MAX_FILE_MB * 1024 * 1024);
    const room = MAX_FILES - kept.length - files.length;
    setError(
      big
        ? t("{name} supera i {n} MB.", { name: big.name, n: MAX_FILE_MB })
        : ok.length > room
          ? t("Puoi allegare al massimo {n} file.", { n: MAX_FILES })
          : null,
    );
    setFiles([...files, ...ok.slice(0, room)]);
  }

  /** Carica i file scelti; quelli già caricati non vengono ripetuti se si riprova dopo un errore. */
  async function upload(): Promise<Attachment[]> {
    if (!files.length) return kept;
    const res = await prepareUploads(files.map((f) => ({ name: f.name, size: f.size })));
    if ("error" in res) throw new Error(res.error);
    let done = kept;
    for (const [i, file] of files.entries()) {
      setBusy(t("Carico il file {i} di {n}…", { i: i + 1, n: files.length }));
      const type = file.type || "application/octet-stream";
      const put = await fetch(res.uploads[i].url, { method: "PUT", headers: { "content-type": type }, body: file }).catch(
        () => null,
      );
      if (!put?.ok) throw new Error(t("Caricamento non riuscito: {error}", { error: file.name }));
      done = [...done, { path: res.uploads[i].path, name: file.name, size: file.size, type }];
      setKept(done);
      setFiles(files.slice(i + 1));
    }
    return done;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(t("Salvo…"));
    try {
      const attachments = await upload();
      setBusy(t("Salvo…"));
      const res = await saveAnnouncement({ id: item?.id, title, body, attachments, notify });
      if (res.error) setError(res.error);
      else onClose(res.ok);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="label" htmlFor={`${id}-titolo`}>{t("Titolo")}</label>
        <input
          id={`${id}-titolo`}
          className="input"
          value={title}
          maxLength={150}
          required
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-testo`}>{t("Messaggio")}</label>
        <textarea
          id={`${id}-testo`}
          className="input"
          rows={6}
          maxLength={10000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      <div className="space-y-2 text-sm">
        <input
          ref={picker}
          type="file"
          multiple
          className="hidden"
          aria-label={t("Allega file")}
          onChange={(e) => addFiles(e.target.files)}
        />
        <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => picker.current?.click()}>
          📎 {t("Allega file")}
        </button>
        <span className="ml-2 text-xs text-stone-500">{t("Documenti, foto o altro, fino a {n} MB l'uno.", { n: MAX_FILE_MB })}</span>
        <ul className="space-y-1">
          {kept.map((a) => (
            <FileRow key={a.path} name={a.name} size={a.size} disabled={!!busy} onRemove={() => setKept(kept.filter((k) => k !== a))} />
          ))}
          {files.map((f, i) => (
            <FileRow key={`${f.name}-${i}`} name={f.name} size={f.size} disabled={!!busy} onRemove={() => setFiles(files.filter((x) => x !== f))} />
          ))}
        </ul>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        {t("Invia una notifica a tutti gli utenti")}
      </label>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={!!busy}>{busy ?? t(item ? "Salva" : "Pubblica")}</button>
        <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => onClose()}>{t("Annulla")}</button>
      </div>
    </form>
  );
}

function FileRow({ name, size, disabled, onRemove }: { name: string; size: number; disabled: boolean; onRemove: () => void }) {
  const t = useT();
  return (
    <li className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2">
      <span className="break-all">
        {name} <span className="text-xs text-stone-500">{fileSize(size)}</span>
      </span>
      <button type="button" className="text-stone-600 underline" disabled={disabled} onClick={onRemove}>{t("Rimuovi")}</button>
    </li>
  );
}
