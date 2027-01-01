import type { LeftOut } from "./propose";

/** Che cosa ha inserito l'ultima bozza proposta, per poterla scartare. Resta solo sul dispositivo di chi l'ha chiesta. */
export type Draft = {
  day: string;
  /** sessioni create dalla bozza */
  created: number[];
  /** [sessione, atleta o ospite (vedi guestKey)] */
  people: [number, string][];
  /** [sessione, allenatore] */
  coaches: [number, string][];
  leftOut: LeftOut[];
};
