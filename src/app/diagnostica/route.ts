import { NextResponse } from "next/server";

// Pagina tecnica: verifica che l'app raggiunga Supabase. Non mostra la chiave.
export async function GET() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const url = rawUrl.trim().replace(/\/rest\/v1\/?$/, "").replace(/[/.]+$/, "");
  const key = rawKey.trim();

  const out: Record<string, unknown> = {
    url_impostato: rawUrl ? JSON.stringify(rawUrl) : "MANCANTE",
    url_usato: url || "MANCANTE",
    chiave: key
      ? `presente, ${key.length} caratteri, inizia con "${key.slice(0, 12)}…"${rawKey !== key ? " (conteneva spazi)" : ""}`
      : "MANCANTE",
  };

  if (url && key) {
    try {
      const res = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
      });
      out.supabase_risponde = res.status;
      out.risposta = (await res.text()).slice(0, 300);
    } catch (e) {
      const err = e as Error & { cause?: { code?: string; message?: string } };
      out.errore = err.message;
      out.causa = err.cause ? `${err.cause.code ?? ""} ${err.cause.message ?? ""}`.trim() : null;
    }
  }

  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
