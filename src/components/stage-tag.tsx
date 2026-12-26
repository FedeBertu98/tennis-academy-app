import { T } from "./lang";

/** Etichetta accanto al nome di chi è in stage. */
export function StageTag() {
  return <span className="ml-2 rounded bg-sky-50 px-1.5 py-0.5 text-xs text-sky-900"><T k="Stage" /></span>;
}
