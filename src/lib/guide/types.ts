import type { Key, Lang } from "@/lib/i18n";

export type Localized = Record<Lang, string>;

/**
 * Nome di un pulsante, di una pagina o di una scritta dell'app, in grassetto e nella lingua di chi legge.
 * Si passa la chiave italiana: se il testo dell'app cambia nome, la guida non compila finché non si aggiorna.
 */
export type Label = (key: Key) => string;

/**
 * Testo di un argomento. Righe che iniziano con "- " = elenco, con "1. " = passaggi numerati,
 * le altre = paragrafi; **grassetto** dove serve.
 */
export type Body = Record<Lang, (l: Label) => string>;

export type Topic = { id: string; title: Localized; body: Body };
export type GuideSection = { title: Localized; topics: Topic[] };
