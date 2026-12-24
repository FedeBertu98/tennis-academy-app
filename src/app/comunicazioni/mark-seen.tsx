"use client";

import { useEffect } from "react";
import { markSeen } from "./actions";

/** Aprire la pagina equivale ad aver letto: azzera il numero nel menu. */
export function MarkSeen({ until }: { until: string }) {
  useEffect(() => {
    markSeen(until).catch(() => {});
  }, [until]);
  return null;
}
