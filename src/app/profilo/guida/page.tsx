import { Suspense } from "react";
import Link from "next/link";
import { Loading, T } from "@/components/lang";
import { getCurrentProfile } from "@/lib/auth";
import { GUIDES, isGuideRole, permissionTopics, type GuideRole } from "@/lib/guide";
import type { GuideSection, Label } from "@/lib/guide/types";
import { translator, type Key } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { GuideText } from "./guide-text";

const TABS: { role: GuideRole; label: Key }[] = [
  { role: "admin", label: "Amministratori" },
  { role: "athlete", label: "Atleti" },
  { role: "coach", label: "Allenatori" },
  { role: "trainer", label: "Preparatori fisici" },
];

const PERMISSIONS_TITLE = { it: "Le tue funzioni da amministratore", en: "Your administrator features" };

export default function GuidaPage({ searchParams }: PageProps<"/profilo/guida">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link href="/profilo" className="text-sm text-brand-800 underline">← <T k="Profilo" /></Link>
        <h1 className="text-xl font-semibold"><T k="Guida" /></h1>
        <p className="text-sm text-stone-600"><T k="Tocca un argomento per aprirlo." /></p>
      </div>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Ognuno vede la guida del proprio ruolo; l'admin può leggere anche le altre. */
async function Content({ searchParams }: Pick<PageProps<"/profilo/guida">, "searchParams">) {
  const [me, lang, sp] = await Promise.all([getCurrentProfile(), getLang(), searchParams]);
  const t = translator(lang);
  const label: Label = (key) => `**${t(key)}**`;
  const isAdmin = me.role === "admin";
  const own: GuideRole = isGuideRole(me.role) ? me.role : "athlete";
  const role = isAdmin && isGuideRole(sp.ruolo) ? sp.ruolo : own;

  const extra = isAdmin ? [] : permissionTopics(me.permissions);
  const sections: GuideSection[] = extra.length ? [...GUIDES[role], { title: PERMISSIONS_TITLE, topics: extra }] : GUIDES[role];

  return (
    <>
      {isAdmin && (
        <nav aria-label={t("Vedi la guida di")} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-stone-600">{t("Vedi la guida di")}</span>
          {TABS.map((tab) => (
            <Link
              key={tab.role}
              href={`/profilo/guida?ruolo=${tab.role}`}
              aria-current={tab.role === role ? "true" : undefined}
              className={`rounded-full border px-3 py-1.5 ${tab.role === role ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white hover:bg-stone-100"}`}
            >
              {t(tab.label)}
            </Link>
          ))}
        </nav>
      )}

      {sections.map((section) => (
        <section key={section.title.it} className="space-y-2">
          <h2 className="pt-2 font-semibold">{section.title[lang]}</h2>
          {section.title === PERMISSIONS_TITLE && (
            <p className="text-sm text-stone-600">
              {t("Sono le istruzioni degli amministratori per le funzioni che ti hanno dato. Se citano una pagina che non vedi, chiedi a loro.")}
            </p>
          )}
          <div className="divide-y divide-stone-200 rounded-xl border border-[#e5e5e5] bg-white shadow-sm">
            {section.topics.map((topic) => (
              <details key={`${role}-${topic.id}`} id={topic.id} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                  {topic.title[lang]}
                  <span aria-hidden className="text-gold-700 transition-transform group-open:rotate-90">›</span>
                </summary>
                <div className="px-4 pb-4">
                  <GuideText text={topic.body[lang](label)} />
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}

      {role !== "admin" && (
        <p className="text-sm text-stone-600">
          {t("Non hai trovato la risposta? Contatta lo staff su WhatsApp o per telefono.")}
        </p>
      )}
    </>
  );
}
