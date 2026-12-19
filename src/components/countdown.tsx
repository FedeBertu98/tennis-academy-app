"use client";

import { useEffect, useState } from "react";

function format(ms: number) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}g ${h}h ${m}m`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m ${String(sec).padStart(2, "0")}s`;
}

/** Conto alla rovescia fino alla scadenza. Chiama onExpire allo scadere. */
export function Countdown({ deadline, onExpire }: { deadline: string; onExpire?: () => void }) {
  const target = new Date(deadline).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const left = now === null ? null : target - now;
  const expired = left !== null && left <= 0;

  useEffect(() => {
    if (expired) onExpire?.();
  }, [expired, onExpire]);

  if (left === null) return <span className="text-stone-400">…</span>;
  if (expired) return <span className="font-medium text-red-700">Chiuso</span>;
  const urgent = left < 3 * 3600 * 1000;
  return (
    <span className={`tabular-nums ${urgent ? "font-semibold text-amber-700" : "text-stone-600"}`}>
      ⏱ {format(left)}
    </span>
  );
}
