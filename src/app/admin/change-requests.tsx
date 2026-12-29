"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { useLang, useT } from "@/components/lang";
import { useSurfaces } from "@/components/surfaces";
import { formatDay } from "@/lib/dates";
import { changeText, preferencesText, type ChangeRequest } from "@/lib/late-changes";
import type { Preferences } from "@/lib/types";
import { decideChangeRequest, type LateState } from "./late-actions";

export type ChangeItem = ChangeRequest & { name: string; /** la presenza com'è adesso */ current: Preferences | null };

/** Richieste di cambio in attesa, di tutti i giorni da oggi in poi. */
export function ChangeRequests({ items, day }: { items: ChangeItem[]; day: string }) {
  const t = useT();
  const lang = useLang();
  const { surfaces } = useSurfaces();
  const [state, action, pending] = useActionState<LateState, FormData>(decideChangeRequest, {});
  if (!items.length && !state.ok && !state.error) return null;

  return (
    <section className="card border-amber-300 bg-amber-50 text-sm">
      <h2 className="font-semibold">
        ✏️ {t("Richieste di cambio")}{" "}
        <span className="font-normal text-stone-600">{t("({n} in attesa)", { n: items.length })}</span>
      </h2>
      {state.error && <p className="mt-1 text-red-700">{state.error}</p>}
      {state.ok && <p className="mt-1 text-emerald-700">✓ {state.ok}</p>}
      <ul className="divide-y divide-amber-200">
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <div>
                <strong>{r.name}</strong> ·{" "}
                {r.day === day ? (
                  formatDay(r.day, lang)
                ) : (
                  <Link href={`/admin?giorno=${r.day}`} className="underline">{formatDay(r.day, lang)}</Link>
                )}
                , {t(r.slot)}
              </div>
              {r.current && <div className="text-stone-500">{t("Ora: {prefs}", { prefs: preferencesText(r.current, surfaces, t) })}</div>}
              <div className="text-stone-800">{t("Chiede: {prefs}", { prefs: changeText(r, surfaces, t) })}</div>
              {r.reason && <div className="text-stone-600">{t("Motivo")}: “{r.reason}”</div>}
            </div>
            <form action={action} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              <button name="decision" value="accept" className="btn py-1" disabled={pending}>{t("Accetta")}</button>
              <ConfirmButton
                name="decision"
                value="reject"
                className="btn-secondary py-1"
                disabled={pending}
                message={t("Rifiutare la richiesta di cambio di {name} ({day}, {slot})? La presenza resta com'è e l'atleta riceverà la risposta.", {
                  name: r.name,
                  day: formatDay(r.day, lang),
                  slot: t(r.slot),
                })}
              >
                {t("Rifiuta")}
              </ConfirmButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
