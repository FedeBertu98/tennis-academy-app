"use client";

import { useState, useTransition } from "react";
import { setLanguage } from "@/app/lingua-actions";
import { LANGS, LANG_NAME } from "@/lib/i18n";
import { useLang } from "./lang";

export function LanguageSwitch() {
  const current = useLang();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={current === l}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await setLanguage(l);
                setError(res.error ?? null);
              })
            }
            className={`rounded-full border px-3 py-1 text-sm ${current === l ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white"}`}
          >
            {LANG_NAME[l]}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
