import { en } from "./en";

export const LANGS = ["it", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAME: Record<Lang, string> = { it: "Italiano", en: "English" };
export const LOCALE: Record<Lang, string> = { it: "it-IT", en: "en-GB" };
export const LANG_COOKIE = "lang";

/** Il testo italiano fa da chiave: se manca la traduzione in en.ts il progetto non compila. */
export type Key = keyof typeof en;
export type Vars = Record<string, string | number>;
export type Translate = (key: Key, vars?: Vars) => string;

export function isLang(v: unknown): v is Lang {
  return LANGS.includes(v as Lang);
}

function make(lang: Lang): Translate {
  return (key, vars) => {
    const text: string = lang === "en" ? en[key] : key;
    return vars ? text.replace(/\{(\w+)\}/g, (m, k) => String(vars[k] ?? m)) : text;
  };
}

const TRANSLATORS: Record<Lang, Translate> = { it: make("it"), en: make("en") };

export function translator(lang: Lang) {
  return TRANSLATORS[lang];
}

/** Messaggi che arrivano dal database: tradotti se li conosciamo, altrimenti lasciati come sono. */
export function translateKnown(t: Translate, message: string) {
  return Object.hasOwn(en, message) ? t(message as Key) : message;
}
