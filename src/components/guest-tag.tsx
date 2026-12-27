import { T } from "./lang";

/** Etichetta accanto al nome di chi viene per un solo allenamento, senza account. */
export function GuestTag() {
  return <span className="ml-1 rounded bg-gold-100 px-1 text-xs font-normal text-brand-900"><T k="ospite" /></span>;
}
