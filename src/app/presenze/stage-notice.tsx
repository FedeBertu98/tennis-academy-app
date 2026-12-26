"use client";

import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import { stageSlotsKey, type Stage } from "@/lib/stage";

/** Spiega a chi è in stage che le presenze sono già segnate e fino a quando può usare l'app. */
export function StageNotice({ stage, today }: { stage: Stage; today: string }) {
  const t = useT();
  const lang = useLang();
  const day = (d: string) => formatDay(d, lang);
  return (
    <div className="card space-y-1 text-sm">
      <h2 className="font-semibold">{t("Il tuo stage: da {from} a {to}, {slots}", { from: day(stage.from), to: day(stage.to), slots: t(stageSlotsKey(stage.slots)) })}</h2>
      <p className="text-stone-600">
        {today > stage.to
          ? t("Lo stage è finito: grazie e a presto!")
          : t("Le presenze di questi giorni sono già segnate: togli solo quelle in cui non vieni.")}{" "}
        {stage.closes && t("Puoi usare l'app fino a {day}.", { day: day(stage.closes) })}
      </p>
    </div>
  );
}
