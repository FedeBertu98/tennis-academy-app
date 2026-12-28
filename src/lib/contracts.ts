import type { SupabaseClient } from "@supabase/supabase-js";
import type { Key } from "./i18n";
import { addDays, isISODate, todayISO } from "./dates";

/** Quanti giorni prima della fine avvisare l'atleta: una notifica per ognuno. */
const NOTICE_DAYS = [30, 7];

/** Contratto di allenamento di un atleta (migration 36). `to` è l'ultimo giorno valido. */
export type Contract = { from: string; to: string };
export type ContractStatus = "ok" | "expiring" | "expired";

type Row = { athlete_id: string; starts_on: string; ends_on: string };

/**
 * Contratti degli atleti: un admin li legge tutti, un atleta solo il proprio.
 * null se la lettura non riesce, per esempio senza la migration 36: l'app continua a funzionare senza contratti.
 */
export async function loadContracts(db: SupabaseClient, athleteId?: string): Promise<Map<string, Contract> | null> {
  let query = db.from("contracts").select("athlete_id, starts_on, ends_on, profiles!inner(role)").eq("profiles.role", "athlete");
  if (athleteId) query = query.eq("athlete_id", athleteId);
  const { data, error } = await query.returns<Row[]>();
  if (error) return null;
  return new Map(data.map((r) => [r.athlete_id, { from: r.starts_on, to: r.ends_on }]));
}

/** Il preavviso in corso (30 o 7), o null se la fine è lontana o già passata. */
export function noticeDue(endsOn: string, today: string): number | null {
  if (endsOn < today) return null;
  const due = NOTICE_DAYS.filter((days) => endsOn <= addDays(today, days));
  return due.length ? Math.min(...due) : null;
}

export function contractStatus(contract: Contract, today = todayISO()): ContractStatus {
  if (contract.to < today) return "expired";
  // un contratto non ancora iniziato è appena stato rinnovato: niente avvisi
  return contract.from <= today && noticeDue(contract.to, today) !== null ? "expiring" : "ok";
}

/** Legge il periodo da un form. */
export function parseContract(formData: FormData): { error: Key } | Contract {
  const from = formData.get("contract_from");
  const to = formData.get("contract_to");
  if (!isISODate(from) || !isISODate(to)) return { error: "Inserisci le date di inizio e fine del contratto." };
  if (from > to) return { error: "La fine del contratto deve essere dopo l'inizio." };
  return { from, to };
}
