"use client";

/** Scelta di uno o più tipi di allenamento. */
export function TypeChips({ types, selected, onChange }: { types: string[]; selected: string[]; onChange: (types: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {types.map((name) => {
        const on = selected.includes(name);
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((x) => x !== name) : [...selected, name])}
            className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white"}`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
