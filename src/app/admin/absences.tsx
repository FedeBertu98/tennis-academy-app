import Link from "next/link";
import { formatDay } from "@/lib/dates";
import type { Lang, Translate } from "@/lib/i18n";
import type { Absence } from "@/lib/late-changes";

/** Assenze comunicate dopo la scadenza, da oggi in poi e per il giorno aperto. */
export function Absences({
  items,
  day,
  t,
  lang,
}: {
  items: (Absence & { name: string })[];
  day: string;
  t: Translate;
  lang: Lang;
}) {
  if (!items.length) return null;
  return (
    <section className="card border-red-200 bg-red-50 text-sm">
      <h2 className="font-semibold">🚫 {t("Assenze comunicate")}</h2>
      <ul className="divide-y divide-red-100">
        {items.map((a) => (
          <li key={`${a.athlete_id}${a.day}${a.slot}`} className="py-2">
            <strong>{a.name}</strong> ·{" "}
            {a.day === day ? (
              formatDay(a.day, lang)
            ) : (
              <Link href={`/admin?giorno=${a.day}`} className="underline">{formatDay(a.day, lang)}</Link>
            )}
            , {t(a.slot)}
            {a.reason && <div className="text-stone-600">{t("Motivo")}: “{a.reason}”</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
