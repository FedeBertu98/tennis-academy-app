"use client";

import { useState } from "react";
import type { Key } from "@/lib/i18n";
import { useT } from "./lang";

export function CopyButton({ text, label = "Copia nomi" }: { text: string; label?: Key }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary px-2 py-1 text-xs"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? t("Copiato ✓") : t(label)}
    </button>
  );
}
