import { translateKnown, type Translate } from "./i18n";
import type { Surface } from "./types";

/** Una superficie dell'elenco gestito dall'admin nella pagina Campi. */
export type SurfaceInfo = {
  key: string;
  name: string;
  /** vuoto per terra rossa e cemento, che hanno i colori fissi qui sotto */
  color: string | null;
  /** utilizzabile per creare nuovi campi */
  active: boolean;
};

export const SURFACE_NAME_MAX = 30;

/** Colori tra cui scegliere: su tutti si legge il testo bianco. */
export const SURFACE_COLORS = ["#2f7d4f", "#0f766e", "#2b5fa8", "#5b4b9a", "#8a4b2a", "#a3264a"];

/** Le due superfici di partenza: nome e colori non si cambiano. */
export const STANDARD_SURFACES: SurfaceInfo[] = [
  { key: "terra_rossa", name: "Terra rossa", color: null, active: true },
  { key: "cemento", name: "Cemento", color: null, active: true },
];

type Place = "app" | "table" | "pdf";
const STANDARD_COLORS: Record<string, Record<Place, string>> = {
  terra_rossa: { app: "#ca3500", table: "#ff6900", pdf: "#d96c28" },
  cemento: { app: "#0069a8", table: "#a6a09b", pdf: "#7f8285" },
};

export function isStandardSurface(key: string) {
  return key in STANDARD_COLORS;
}

export function surfaceColor(surfaces: SurfaceInfo[], key: string, place: Place = "app") {
  return STANDARD_COLORS[key]?.[place] ?? surfaces.find((s) => s.key === key)?.color ?? "#57534e";
}

/** Nome nella lingua di chi guarda; quelli inventati dall'admin restano come li ha scritti. */
export function surfaceName(surfaces: SurfaceInfo[], key: Surface, t: Translate) {
  if (key === "indifferente") return t("Indifferente");
  const name = [...surfaces, ...STANDARD_SURFACES].find((s) => s.key === key)?.name;
  return name ? translateKnown(t, name) : "?";
}

/** Superfici che un atleta può preferire: quelle dei campi attivi, più quella già scelta. */
export function preferableSurfaces(offered: string[], current: Surface): Surface[] {
  const list = ["indifferente", ...offered];
  return list.includes(current) ? list : [...list, current];
}
