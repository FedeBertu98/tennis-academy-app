"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "./lang";

const LEVELS = [100, 150, 200, 300];
/** larghezza in pixel di ogni pagina disegnata: resta nitida anche ingrandita */
const PAGE_PX = 3000;

/** Disegna le pagine del PDF: dentro l'app installata su iPhone un PDF aperto da solo non si può richiudere. */
async function drawPages(data: Uint8Array, box: HTMLElement, isStale: () => boolean) {
  // la versione "legacy" funziona anche sui telefoni non aggiornati; si scarica solo aprendo l'anteprima
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data });
  try {
    const pdf = await task.promise;
    for (let n = 1; n <= pdf.numPages && !isStale(); n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: PAGE_PX / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      canvas.className = "block w-full bg-white shadow";
      await page.render({ canvas, viewport }).promise;
      if (!isStale()) box.append(canvas);
    }
  } finally {
    await task.destroy();
  }
}

/** Anteprima a tutto schermo di un PDF, da cui si può condividerlo o scaricarlo. */
export function PdfPreview({ file, title, onClose }: { file: File; title: string; onClose: () => void }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [zoom, setZoom] = useState(LEVELS[0]);
  const level = LEVELS.indexOf(zoom);
  const canShare = !!navigator.canShare?.({ files: [file] });

  useEffect(() => {
    const el = dialog.current!;
    if (!el.open) el.showModal();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const box = pages.current!;
    let stale = false;
    file
      .arrayBuffer()
      .then((buffer) => drawPages(new Uint8Array(buffer), box, () => stale))
      .then(() => !stale && setState("ready"))
      .catch((e) => {
        console.error(e);
        if (!stale) setState("failed");
      });
    return () => {
      stale = true;
      box.replaceChildren();
    };
  }, [file]);

  // ingrandendo resta al centro il punto che si stava guardando
  const center = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const el = scroller.current!;
    if (!center.current) return;
    el.scrollLeft = center.current.x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = center.current.y * el.scrollHeight - el.clientHeight / 2;
  }, [zoom]);
  function changeZoom(next: number) {
    const el = scroller.current!;
    center.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
    setZoom(next);
  }

  function download() {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function share() {
    try {
      await navigator.share({ files: [file], title });
    } catch (e) {
      if ((e as Error).name !== "AbortError") download();
    }
  }

  const zoomButton = "flex h-10 w-10 items-center justify-center text-xl text-stone-800 hover:bg-stone-100 disabled:opacity-30";
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-stone-200 text-sm text-stone-900 print:hidden"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-stone-300 bg-white px-3 py-2">
          <button type="button" className="btn-secondary" onClick={() => dialog.current?.close()}>
            {t("Chiudi")}
          </button>
          <div className="flex items-center overflow-hidden rounded-lg border border-stone-300 bg-white">
            <button type="button" className={zoomButton} aria-label={t("Rimpicciolisci")} disabled={level === 0} onClick={() => changeZoom(LEVELS[level - 1])}>
              −
            </button>
            <span className="w-12 text-center tabular-nums" aria-live="polite">{zoom}%</span>
            <button type="button" className={zoomButton} aria-label={t("Ingrandisci")} disabled={level === LEVELS.length - 1} onClick={() => changeZoom(LEVELS[level + 1])}>
              +
            </button>
          </div>
          <button type="button" className="btn" onClick={canShare ? share : download}>
            {canShare ? t("Condividi") : t("Scarica")}
          </button>
        </div>
        <div ref={scroller} className="min-h-0 flex-1 overflow-auto overscroll-contain p-2 sm:p-4">
          {state === "loading" && <p className="p-4 text-center text-stone-600">{t("Caricamento…")}</p>}
          {state === "failed" && (
            <p role="alert" className="p-4 text-center text-red-700">
              {t("Anteprima non riuscita. Puoi comunque aprire il PDF con il pulsante in alto a destra.")}
            </p>
          )}
          <div ref={pages} className="space-y-3" style={{ width: `${zoom}%` }} />
        </div>
      </div>
    </dialog>
  );
}
