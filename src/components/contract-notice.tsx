import { contractStatus, loadContracts } from "@/lib/contracts";
import { formatDay } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Avviso in cima a ogni pagina per l'atleta con il contratto in scadenza o scaduto.
 * Non si può chiudere: sparisce quando l'admin rinnova. L'app resta utilizzabile per intero.
 */
export async function ContractNotice() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return null;
  const contract = (await loadContracts(supabase, auth.claims.sub))?.get(auth.claims.sub);
  const status = contract && contractStatus(contract);
  if (!contract || !status || status === "ok") return null;

  const lang = await getLang();
  const t = translator(lang);
  const vars = { day: formatDay(contract.to, lang, { weekday: undefined, year: "numeric" }) };
  return (
    <p
      role="status"
      className={`mb-4 rounded-lg border p-3 text-sm print:hidden ${
        status === "expired" ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"
      }`}
    >
      <strong>{t(status === "expired" ? "Contratto scaduto" : "Contratto in scadenza")}</strong>
      {" · "}
      {status === "expired"
        ? t("Il tuo contratto di allenamento è scaduto il {day}. Contatta lo staff per rinnovarlo: intanto puoi continuare a usare l'app.", vars)
        : t("Il tuo contratto di allenamento scade il {day}. Contatta lo staff per rinnovarlo.", vars)}
    </p>
  );
}
