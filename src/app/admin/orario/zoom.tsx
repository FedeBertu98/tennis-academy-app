"use client";

import { useSyncExternalStore } from "react";
import { useT } from "@/components/lang";

const LEVELS = [50, 65, 80, 100, 125, 150];
const DEFAULT = 100;
const KEY = "orario-zoom";

const listeners = new Set<() => void>();
/** valore scelto in questa visita: vale anche se il browser non lascia salvare */
let chosen: number | null = null;

function read() {
  if (chosen !== null) return chosen;
  try {
    const saved = Number(localStorage.getItem(KEY));
    chosen = LEVELS.includes(saved) ? saved : DEFAULT;
  } catch {
    chosen = DEFAULT;
  }
  return chosen;
}

function save(level: number) {
  chosen = level;
  try {
    localStorage.setItem(KEY, String(level));
  } catch {
    // navigazione privata o memoria piena: resta valido finché la pagina è aperta
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Grandezza dei campi in percentuale, ricordata su questo dispositivo. */
export function useCourtZoom() {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

export function ZoomControl({ zoom }: { zoom: number }) {
  const t = useT();
  const i = LEVELS.indexOf(zoom);
  const button = "flex h-9 w-9 items-center justify-center text-lg text-stone-800 hover:bg-stone-100 disabled:opacity-30";
  return (
    <div className="flex items-center justify-end gap-2 text-sm text-stone-600">
      <span>{t("Grandezza dei campi")}</span>
      <div className="flex items-center overflow-hidden rounded-lg border border-stone-300 bg-white">
        <button type="button" className={button} aria-label={t("Rimpicciolisci i campi")} disabled={i === 0} onClick={() => save(LEVELS[i - 1])}>
          −
        </button>
        <button
          type="button"
          className="h-9 w-14 border-x border-stone-300 text-center tabular-nums text-stone-800 hover:bg-stone-100"
          title={t("Torna alla grandezza normale")}
          aria-live="polite"
          onClick={() => save(DEFAULT)}
        >
          {zoom}%
        </button>
        <button
          type="button"
          className={button}
          aria-label={t("Ingrandisci i campi")}
          disabled={i === LEVELS.length - 1}
          onClick={() => save(LEVELS[i + 1])}
        >
          +
        </button>
      </div>
    </div>
  );
}
