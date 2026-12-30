import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

const PUBLIC_PATHS = ["/api/promemoria", "/login", "/auth", "/password-dimenticata", "/privacy", "/diagnostica", "/sw.js", "/manifest.webmanifest", "/icon-", "/apple-icon"];

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/diagnostica") || request.nextUrl.pathname.startsWith("/api/promemoria"))
    return NextResponse.next();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    supabaseEnv().url,
    supabaseEnv().key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Aggiorna la sessione (refresh del token) ad ogni richiesta
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));
  if (!user && !isPublic) return redirectTo("/login");

  // Chi ha già fatto l'accesso non deve rivedere il modulo: l'icona sulla schermata Home può essere stata
  // salvata da /login e aprire sempre quella pagina. Con un parametro (NO_PROFILE_PATH) il modulo resta, per non girare in tondo.
  if (user && request.method === "GET" && path === "/login" && !request.nextUrl.search) return redirectTo("/");

  return response;

  function redirectTo(pathname: string) {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // la sessione appena rinnovata va consegnata anche con il reindirizzamento, altrimenti si perde
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
