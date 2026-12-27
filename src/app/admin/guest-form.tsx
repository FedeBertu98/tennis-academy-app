"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { GUEST_LEVEL_MAX, GUEST_NAME_MAX } from "@/lib/guests";
import type { Slot } from "@/lib/types";
import { addGuest } from "./actions";

/** Aggiunge ai disponibili chi viene per un solo allenamento e non ha un account. */
export function GuestForm({ day, slot }: { day: string; slot: Slot }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const close = () => {
    setOpen(false);
    setName("");
    setLevel("");
    setError(null);
  };
  if (!open)
    return (
      <button type="button" className="btn-secondary mt-2 w-full py-1 text-sm" onClick={() => setOpen(true)}>
        ＋ {t("Ospite")}
      </button>
    );
  return (
    <form
      className="mt-2 space-y-2 rounded-lg bg-stone-50 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await addGuest(day, slot, name, level);
          if ("error" in res) setError(res.error);
          else close();
        });
      }}
    >
      <input
        autoFocus
        required
        className="input py-1 text-sm"
        maxLength={GUEST_NAME_MAX}
        placeholder={t("Nome dell'ospite")}
        aria-label={t("Nome dell'ospite")}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="input py-1 text-sm"
        maxLength={GUEST_LEVEL_MAX}
        placeholder={t("Livello (facoltativo)")}
        aria-label={t("Livello (facoltativo)")}
        value={level}
        onChange={(e) => setLevel(e.target.value)}
      />
      {error && <p className="text-xs text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button className="btn py-1 text-sm" disabled={pending || !name.trim()}>{t("Aggiungi")}</button>
        <button type="button" className="btn-secondary py-1 text-sm" onClick={close}>{t("Annulla")}</button>
      </div>
    </form>
  );
}
