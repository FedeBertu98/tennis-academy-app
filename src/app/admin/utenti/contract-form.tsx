"use client";

import { startTransition, useActionState } from "react";
import { useLang, useT } from "@/components/lang";
import type { Contract, ContractStatus } from "@/lib/contracts";
import { formatDay } from "@/lib/dates";
import { removeContract, saveContract, type AdminState } from "./actions";
import { Feedback } from "./feedback";

/** Periodo del contratto di allenamento di un atleta: lo inserisce l'admin, l'atleta lo legge nel Profilo. */
export function ContractForm({ id, contract, status }: { id: string; contract: Contract | null; status: ContractStatus | null }) {
  const t = useT();
  const lang = useLang();
  // un solo stato per i due pulsanti, così resta visibile solo l'ultimo messaggio
  const [state, run, pending] = useActionState<AdminState, FormData>(
    (prev, formData) => (formData.has("remove") ? removeContract(prev, formData) : saveContract(prev, formData)),
    {},
  );
  const day = (d: string) => formatDay(d, lang, { weekday: undefined, year: "numeric" });

  return (
    <form
      // non "action": con un errore React rimetterebbe le date di prima
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(formData));
      }}
      className="card space-y-3"
    >
      <div>
        <h2 className="font-semibold">{t("Contratto di allenamento")}</h2>
        {contract && status && (
          <p className={`text-sm ${status === "expired" ? "font-semibold text-red-700" : status === "expiring" ? "font-semibold text-amber-700" : "text-stone-600"}`}>
            {t(status === "expired" ? "Scaduto il {day}." : status === "expiring" ? "In scadenza: finisce il {day}." : "Valido fino al {day}.", { day: day(contract.to) })}
          </p>
        )}
        <p className="text-sm text-stone-600">
          {t("L'atleta riceve una notifica 30 e 7 giorni prima della fine. Dopo la scadenza vede un avviso fisso, ma può continuare a usare tutta l'app.")}
        </p>
      </div>
      <input type="hidden" name="id" value={id} />
      <div key={`${contract?.from}|${contract?.to}`} className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="contract_from">{t("Inizio contratto")}</label>
          <input id="contract_from" name="contract_from" type="date" className="input" defaultValue={contract?.from} required />
        </div>
        <div>
          <label className="label" htmlFor="contract_to">{t("Fine contratto")}</label>
          <input id="contract_to" name="contract_to" type="date" className="input" defaultValue={contract?.to} required />
        </div>
      </div>
      <Feedback state={state} />
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={pending}>{t(pending ? "Salvataggio…" : "Salva contratto")}</button>
        {contract && (
          <button name="remove" value="1" formNoValidate className="btn-secondary" disabled={pending}>{t("Togli contratto")}</button>
        )}
      </div>
    </form>
  );
}
