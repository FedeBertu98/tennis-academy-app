import { MORNING_END, type Slot } from "./types";

export type LateStatus = "pending" | "accepted" | "rejected";

export type LateRequest = {
  id: number;
  athlete_id: string;
  day: string;
  slot: Slot;
  message: string | null;
  status: LateStatus;
};

/** Messaggio dell'atleta: stesso limite della nota di presenza, dove finisce se la richiesta è accettata. */
export const LATE_MESSAGE_MAX = 300;

/** Inizio della prima fascia standard di mattina e pomeriggio (come late_close_for nel database). */
export function slotStarts(standard: { start: string }[]): Record<Slot, string> {
  const starts = standard.map((s) => s.start).sort();
  return {
    mattina: starts.find((s) => s < MORNING_END) ?? "09:00",
    pomeriggio: starts.find((s) => s >= MORNING_END) ?? "14:00",
  };
}
