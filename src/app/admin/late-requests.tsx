"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import type { LateRequest } from "@/lib/late-requests";
import { decideLateRequest, type LateState } from "./late-actions";

export type LateItem = LateRequest & { name: string; ranking: string };

/** Richieste arrivate dopo la scadenza: in attesa (di tutti i giorni) e rifiutate del giorno aperto. */
export function LateRequests({ items, day }: { items: LateItem[]; day: string }) {
  const t = useT();
  const lang = useLang();
  const [state, action, pending] = useActionState<LateState, FormData>(decideLateRequest, {});
  if (!items.length && !state.ok && !state.error) return null;
  const waiting = items.filter((i) => i.status === "pending").length;

  return (
    <section className="card border-amber-300 bg-amber-50 text-sm">
      <h2 className="font-semibold">
        🕐 {t("Richieste in ritardo")} <span className="font-normal text-stone-600">{t("({n} in attesa)", { n: waiting })}</span>
      </h2>
      {state.error && <p className="mt-1 text-red-700">{state.error}</p>}
      {state.ok && <p className="mt-1 text-emerald-700">✓ {state.ok}</p>}
      <ul className="divide-y divide-amber-200">
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <div>
                <strong>{r.name}</strong> <span className="text-xs text-stone-600">{r.ranking}</span>
              </div>
              <div className="text-stone-700">
                {r.day === day ? (
                  formatDay(r.day, lang)
                ) : (
                  <Link href={`/admin?giorno=${r.day}`} className="underline">{formatDay(r.day, lang)}</Link>
                )}
                , {t(r.slot)}
                {r.status === "rejected" && <span className="text-stone-500"> · {t("rifiutata")}</span>}
              </div>
              {r.message && <div className="text-stone-600">{t("Motivo")}: “{r.message}”</div>}
            </div>
            <form action={action} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              <button
                name="decision"
                value="accept"
                className={r.status === "pending" ? "btn py-1" : "btn-secondary py-1"}
                disabled={pending}
              >
                {t(r.status === "pending" ? "Accetta" : "Accetta comunque")}
              </button>
              {r.status === "pending" && (
                <ConfirmButton
                  name="decision"
                  value="reject"
                  className="btn-secondary py-1"
                  disabled={pending}
                  message={t("Rifiutare la richiesta in ritardo di {name} ({day}, {slot})? L'atleta riceverà la risposta.", {
                    name: r.name,
                    day: formatDay(r.day, lang),
                    slot: t(r.slot),
                  })}
                >
                  {t("Rifiuta")}
                </ConfirmButton>
              )}
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
