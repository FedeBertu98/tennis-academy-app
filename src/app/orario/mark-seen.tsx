"use client";

import { useEffect } from "react";
import { markScheduleSeen } from "./actions";

/** Aprire l'orario di un giorno equivale ad averlo visto. */
export function MarkScheduleSeen({ day, until }: { day: string; until: string }) {
  useEffect(() => {
    markScheduleSeen(day, until).catch(() => {});
  }, [day, until]);
  return null;
}
