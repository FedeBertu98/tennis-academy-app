"use client";

import { useT } from "@/components/lang";

/** Etichetta di una sessione che resta nel registro ma non conta nel riepilogo. */
export function NegativeBadge() {
  const t = useT();
  return <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-800">{t("Sessione negativa")}</span>;
}

export function NegativeCheckbox({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const t = useT();
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium">{t("Sessione negativa")}</span>
        <span className="block text-xs text-stone-600">{t("Svolta male o non completata: resta nel registro ma non conta nel riepilogo.")}</span>
      </span>
    </label>
  );
}
