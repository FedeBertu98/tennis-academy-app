"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setAvailability } from "./actions";
import { formatDay } from "@/lib/dates";
import { SLOTS, type Slot } from "@/lib/types";

const SLOT_LABEL: Record<Slot, string> = { mattina: "☀️ Mattina", pomeriggio: "🌇 Pomeriggio" };

export function AvailabilityList({ days, initial }: { days: string[]; initial: string[] }) {
  const [selected, setSelected] = useState(() => new Set(initial));
  const [optimistic, setOptimistic] = useOptimistic(
    selected,
    (cur, { key, on }: { key: string; on: boolean }) => {
      const next = new Set(cur);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    },
  );
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(day: string, slot: Slot) {
    const key = `${day}|${slot}`;
    const on = !optimistic.has(key);
    setError(null);
    startTransition(async () => {
      setOptimistic({ key, on });
      const res = await setAvailability(day, slot, on);
      if ("error" in res && res.error) {
        setError(res.error);
        return;
      }
      setSelected((cur) => {
        const next = new Set(cur);
        if (on) next.add(key);
        else next.delete(key);
        return next;
      });
    });
  }

  return (
    <div className="space-y-3">
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {days.map((day, i) => (
        <div key={day} className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="font-medium capitalize">
            {i === 0 ? "Oggi · " : i === 1 ? "Domani · " : ""}
            {formatDay(day)}
          </div>
          <div className="flex gap-2">
            {SLOTS.map((slot) => {
              const on = optimistic.has(`${day}|${slot}`);
              return (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(day, slot)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition sm:flex-none ${
                    on
                      ? "border-green-700 bg-green-700 text-white"
                      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {SLOT_LABEL[slot]} {on ? "✓" : ""}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
