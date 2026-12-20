import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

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

  // Sessione: c'è il cookie? Supabase riconosce l'utente? Il profilo si legge?
  try {
    const all = (await cookies()).getAll();
    out.cookie_sessione = all.filter((c) => c.name.startsWith("sb-")).map((c) => `${c.name} (${c.value.length} car.)`);
    const supabase = await createClient();
    const { data: u, error: ue } = await supabase.auth.getUser();
    out.utente = u.user ? u.user.email : null;
    out.errore_utente = ue?.message ?? null;
    if (u.user) {
      const { data: p, error: pe } = await supabase.from("profiles").select("role, first_name").eq("id", u.user.id).maybeSingle();
      out.profilo = p;
      out.errore_profilo = pe?.message ?? null;
    }
  } catch (e) {
    out.errore_sessione = (e as Error).message;
  }

  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
