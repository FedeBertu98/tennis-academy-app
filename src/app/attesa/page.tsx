import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loading } from "@/components/lang";
import { PushToggle } from "@/components/push-toggle";
import { getSignedInProfile } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { requestedRole } from "@/lib/staff-requests";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL } from "@/lib/types";

/** Cosa vede chi si è registrato come allenatore o preparatore finché un admin non risponde. */
export default function AttesaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const [me, t, supabase] = await Promise.all([getSignedInProfile(), getT(), createClient()]);
  if (me.role !== "pending") redirect("/");
  const role = await requestedRole(supabase, me.id);
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="card space-y-3">
        <h1 className="text-xl font-semibold">⏳ {t("Richiesta in attesa")}</h1>
        <p>{t("Ciao {name}, la tua registrazione è arrivata.", { name: me.first_name })}</p>
        {role && (
          <p>
            {t("Ruolo richiesto")}: <strong>{t(ROLE_LABEL[role])}</strong>
          </p>
        )}
        <p className="text-sm text-stone-600">
          {t("Un amministratore deve approvarla: fino ad allora non puoi vedere orari e comunicazioni. Se hai scelto il ruolo sbagliato, avvisa lo staff: può correggerlo senza farti registrare di nuovo.")}
        </p>
        <a href="/attesa" className="btn-secondary inline-block">{t("Controlla di nuovo")}</a>
      </div>
      <PushToggle prompt="Ricevi una notifica quando la richiesta viene approvata" />
    </div>
  );
}
