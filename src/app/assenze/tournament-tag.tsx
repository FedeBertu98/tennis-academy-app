import type { Translate } from "@/lib/i18n";

/** Etichetta delle assenze per torneo, che si contano a parte. */
export function TournamentTag({ t }: { t: Translate }) {
  return <span className="ml-2 rounded bg-gold-100 px-1.5 py-0.5 text-xs text-brand-900">{t("Torneo")}</span>;
}
