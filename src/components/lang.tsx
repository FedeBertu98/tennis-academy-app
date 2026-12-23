"use client";

import { createContext, useContext, useEffect } from "react";
import { translator, type Key, type Lang, type Vars } from "@/lib/i18n";

const LangContext = createContext<Lang>("it");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  // <html> sta nella parte statica della pagina, uguale per tutti: la lingua si allinea qui
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <LangContext value={lang}>{children}</LangContext>;
}

export function useLang() {
  return useContext(LangContext);
}

export function useT() {
  return translator(useLang());
}

/** Testo tradotto nelle parti statiche delle pagine, che non possono leggere la lingua dal server. */
export function T({ k, vars }: { k: Key; vars?: Vars }) {
  return useT()(k, vars);
}

export function Loading() {
  return <p className="text-stone-500"><T k="Caricamento…" /></p>;
}
