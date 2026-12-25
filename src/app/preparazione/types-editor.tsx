"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { addType, removeType } from "./actions";

/** Elenco dei tipi di allenamento tra cui scegliere. */
export function TypesEditor({ types }: { types: string[] }) {
  const t = useT();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: true } | { error: string }>) =>
    startTransition(async () => {
      const res = await action();
      setError("error" in res ? res.error : null);
      if ("ok" in res) setName("");
    });

  return (
    <details className="card text-sm" open={types.length === 0 || undefined}>
      <summary className="cursor-pointer font-semibold">{t("Tipi di allenamento")} ({types.length})</summary>
      <p className="mt-2 text-xs text-stone-600">{t("Togliere un tipo non cambia gli allenamenti già registrati.")}</p>
      <ul className="divide-y divide-stone-100">
        {types.map((x) => (
          <li key={x} className="flex items-center justify-between gap-3 py-2">
            {x}
            <button
              type="button"
              className="text-xs text-stone-600 underline"
              disabled={pending}
              onClick={() => confirm(t("Togliere il tipo “{name}” dall'elenco?", { name: x })) && run(() => removeType(x))}
            >
              {t("Togli")}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addType(name));
        }}
      >
        <input className="input" required maxLength={40} aria-label={t("Nuovo tipo")} placeholder={t("Nuovo tipo")} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={pending}>{t("Aggiungi")}</button>
      </form>
      {error && <p className="mt-2 text-red-700" role="alert">{error}</p>}
    </details>
  );
}
