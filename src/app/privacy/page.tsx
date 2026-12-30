import { Fragment, Suspense } from "react";
import Link from "next/link";
import { Loading } from "@/components/lang";
import { LanguageSwitch } from "@/components/language-switch";
import { formatDay } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { PRIVACY, PRIVACY_UPDATED } from "@/lib/privacy";
import type { Block } from "@/lib/privacy/types";
import { createClient } from "@/lib/supabase/server";

/** Informativa privacy: si legge anche senza accesso (vedi PUBLIC_PATHS in proxy.ts). */
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const supabase = await createClient();
  const [lang, { data: auth }] = await Promise.all([getLang(), supabase.auth.getClaims()]);
  const t = translator(lang);
  const { intro, sections } = PRIVACY[lang];
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href={auth ? "/profilo" : "/login"} className="text-sm text-brand-800 underline">
          ← {t(auth ? "Profilo" : "Torna al login")}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{t("Informativa privacy")}</h1>
            <p className="text-sm text-stone-600">
              {t("Aggiornata il {day}", { day: formatDay(PRIVACY_UPDATED, lang, { weekday: undefined, year: "numeric" }) })}
            </p>
          </div>
          <LanguageSwitch />
        </div>
        <p className="text-sm leading-relaxed text-stone-700">{intro}</p>
      </div>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="space-y-3 text-sm leading-relaxed text-stone-700">
          <h2 className="text-lg font-semibold text-stone-900">{s.title}</h2>
          {s.blocks.map((block, i) => <BlockView key={i} block={block} />)}
        </section>
      ))}
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  if (block.kind === "p") return <p><Inline text={block.text} /></p>;
  if (block.kind === "list")
    return (
      <ul className="list-disc space-y-1.5 pl-5">
        {block.items.map((item) => <li key={item} className="pl-1"><Inline text={item} /></li>)}
      </ul>
    );
  // sul telefono ogni riga diventa un riquadro, con il nome della colonna davanti al valore
  return (
    <table className="block w-full overflow-hidden rounded-xl border border-[#e5e5e5] text-left sm:table">
      <thead className="hidden bg-stone-100 text-stone-900 sm:table-header-group">
        <tr>{block.head.map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
      </thead>
      <tbody className="block divide-y divide-stone-200 sm:table-row-group">
        {block.rows.map((row) => (
          <tr key={row[0]} className="block space-y-1 px-3 py-3 align-top sm:table-row sm:p-0">
            {row.map((cell, i) => (
              <td key={i} className={`block sm:table-cell sm:px-3 sm:py-2 ${i === 0 ? "font-medium text-stone-900" : ""}`}>
                {i > 0 && <span className="text-stone-500 sm:hidden">{block.head[i]}{block.head[i].endsWith("?") ? " " : ": "}</span>}
                <Inline text={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** **grassetto** e [collegamenti](https://…). */
function Inline({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    if (part.startsWith("**")) return <strong key={i} className="font-semibold text-stone-900">{part.slice(2, -2)}</strong>;
    const [label, href] = part.slice(1, -1).split("](");
    return <a key={i} href={href} className="break-words text-brand-800 underline">{label}</a>;
  });
}
