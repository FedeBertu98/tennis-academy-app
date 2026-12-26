"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { useT } from "@/components/lang";
import { ROLE_LABEL, type RequestableRole } from "@/lib/types";
import { decideStaffRequest, type AdminState } from "./actions";

export type StaffRequest = {
  id: string;
  name: string;
  email: string | null;
  role: RequestableRole;
  /** false finché la persona non apre il link di conferma ricevuto via email */
  confirmed: boolean;
};

/** Allenatori e preparatori che si sono registrati e aspettano l'approvazione. */
export function StaffRequests({ items }: { items: StaffRequest[] }) {
  const t = useT();
  const [state, action, pending] = useActionState<AdminState, FormData>(decideStaffRequest, {});
  if (!items.length && !state.ok && !state.error) return null;

  return (
    <section className="card border-amber-300 bg-amber-50 text-sm">
      <h2 className="font-semibold">
        👤 {t("Richieste di registrazione")}{" "}
        <span className="font-normal text-stone-600">{t("({n} in attesa)", { n: items.length })}</span>
      </h2>
      {state.error && <p className="mt-1 text-red-700">{state.error}</p>}
      {state.ok && <p className="mt-1 text-emerald-700">✓ {state.ok}</p>}
      <ul className="divide-y divide-amber-200">
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <Link href={`/admin/utenti/${r.id}`} className="font-semibold underline">{r.name}</Link>
              <div className="text-stone-700">{t("Ruolo richiesto")}: {t(ROLE_LABEL[r.role])}</div>
              <div className="break-all text-stone-600">{r.email}</div>
              {!r.confirmed && (
                <div className="text-amber-800">{t("Non ha ancora confermato l'email: potrai approvare quando l'avrà fatto.")}</div>
              )}
            </div>
            <form action={action} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="role" value={r.role} />
              {r.confirmed && (
                <button name="decision" value="accept" className="btn py-1" disabled={pending}>{t("Approva")}</button>
              )}
              <ConfirmButton
                name="decision"
                value="reject"
                className="btn-secondary py-1"
                disabled={pending}
                message={t("Rifiutare la richiesta di {name}? L'account viene eliminato; la persona potrà registrarsi di nuovo.", { name: r.name })}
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
