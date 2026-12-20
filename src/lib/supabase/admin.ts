import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Client con la chiave segreta (solo lato server): serve per creare/eliminare
 * account e impostare password. Usarlo SOLO dopo aver verificato che chi chiama è admin.
 */
export function createAdminClient() {
  const secret = (process.env.SUPABASE_SECRET_KEY ?? "").trim();
  if (!secret) return null;
  return createClient(supabaseEnv().url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
