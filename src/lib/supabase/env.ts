/** Legge le variabili di Supabase ripulendo errori comuni di copia/incolla. */
export function supabaseEnv() {
  const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  // Toglie spazi, "/" o "." finali e un eventuale "/rest/v1" incollato per errore
  const url = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/[/.]+$/, "");
  if (!url || !key) {
    throw new Error(
      "Mancano NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY nelle variabili d'ambiente.",
    );
  }
  return { url, key };
}
