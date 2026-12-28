"use client";

import { useState } from "react";
import { useT } from "./lang";
import { PdfPreview } from "./pdf-preview";

/** Crea il PDF dell'orario e ne mostra l'anteprima, da cui si può condividere o scaricare. */
export function PrintButton({ day }: { day: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  async function make() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/orario/pdf?giorno=${day}`);
      if (!res.ok) throw new Error(await res.text());
      setFile(new File([await res.blob()], `${t("orario")}-${day}.pdf`, { type: "application/pdf" }));
    } catch (e) {
      setError(t("PDF non creato: {error}", { error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center gap-2 print:hidden">
      {error && <span className="text-red-700">{error}</span>}
      <button type="button" className="btn-secondary" onClick={make} disabled={busy}>
        {busy ? t("Creo il PDF…") : `📄 ${t("Anteprima PDF")}`}
      </button>
      {file && <PdfPreview file={file} title={t("Orario {day}", { day })} onClose={() => setFile(null)} />}
    </span>
  );
}
