import { T } from "./lang";

/** Etichetta di un allenamento annullato per pioggia. */
export function CancelledTag() {
  return (
    <span className="shrink-0 whitespace-nowrap rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-800">
      🌧️ <T k="Annullato" />
    </span>
  );
}
