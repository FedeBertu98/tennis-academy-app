import { NextResponse, type NextRequest } from "next/server";
import { welcomePath } from "@/lib/staff-requests";
import { createClient } from "@/lib/supabase/server";

// Link dei modelli email predefiniti di Supabase: scambia il codice con una sessione. Funziona solo nel
// browser da cui è partita la richiesta; i nostri modelli (supabase/email) usano /auth/conferma.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "";
  const next = /^\/[a-z0-9\-/]*$/i.test(nextParam) ? nextParam : null;
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next ?? (await welcomePath(supabase, data.user.id))}`);
  }
  return NextResponse.redirect(`${origin}/auth/conferma`);
}
