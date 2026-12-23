"use client";

import { useState } from "react";
import { useT } from "./lang";

/**
 * Crea il PDF dell'orario. Sul telefono apre il pannello di condivisione
 * (salva in File, WhatsApp…); sul computer lo scarica.
 */
export function PrintButton({ day }: { day: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function make() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/orario/pdf?giorno=${day}`);
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const name = `${t("orario")}-${day}.pdf`;
      const file = new File([blob], name, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: t("Orario {day}", { day }) });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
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
        {busy ? t("Creo il PDF…") : "📄 PDF"}
      </button>
    </span>
  );
}
