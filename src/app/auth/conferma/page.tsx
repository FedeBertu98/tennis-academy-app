import { Suspense } from "react";
import { Loading } from "@/components/lang";
import { LanguageSwitch } from "@/components/language-switch";
import { ConfirmForm, InvalidLink } from "./confirm-form";
import { isLinkType } from "./link-type";

/**
 * Arrivo dei link ricevuti via email. Il codice si usa solo toccando il pulsante, perché alcuni
 * servizi di posta aprono i link da soli per controllarli e lo consumerebbero. Funziona anche se il
 * link si apre in un browser diverso da quello della richiesta (es. app nella schermata Home).
 */
export default function ConfermaPage({ searchParams }: PageProps<"/auth/conferma">) {
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
      <div className="flex justify-center pt-2">
        <LanguageSwitch />
      </div>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/auth/conferma">, "searchParams">) {
  const { token_hash, type } = await searchParams;
  if (typeof token_hash !== "string" || !token_hash || !isLinkType(type)) return <InvalidLink />;
  return <ConfirmForm tokenHash={token_hash} type={type} />;
}
