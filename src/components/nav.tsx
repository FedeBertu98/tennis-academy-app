import { NavMenu } from "./nav-menu";
import { createClient } from "@/lib/supabase/server";
import { getLang } from "@/lib/i18n/server";
import type { Key } from "@/lib/i18n";
import { isCoaching } from "@/lib/coaching";
import { LangProvider } from "./lang";
import { signOut } from "@/app/actions";
import type { Role } from "@/lib/types";

export async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data }, { data: unread }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).single<{ role: Role }>(),
    supabase.rpc("unread_announcements"),
  ]);
  const role = data?.role ?? "athlete";

  // Per l'admin: registrazioni di allenatori e preparatori da approvare, e se allena anche lui
  const [{ count: requests }, coaching] =
    role === "admin"
      ? await Promise.all([
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "pending"),
          isCoaching(supabase, user.id),
        ])
      : [{ count: 0 }, false];

  const links: { href: string; label: Key }[] =
    role === "admin"
      ? [
          { href: "/admin", label: "Disponibili" },
          { href: "/admin/orario", label: "Orario" },
          ...(coaching ? [{ href: "/orario", label: "I miei allenamenti" } as const] : []),
          { href: "/assenze", label: "Assenze" },
          { href: "/preparazione", label: "Preparazione" },
          { href: "/comunicazioni", label: "Comunicazioni" },
          { href: "/admin/campi", label: "Campi" },
          { href: "/admin/utenti", label: "Utenti" },
          { href: "/admin/statistiche", label: "Statistiche" },
          { href: "/admin/impostazioni", label: "Impostazioni" },
          { href: "/profilo", label: "Profilo" },
        ]
      : role === "coach"
        ? [
            { href: "/orario", label: "Orario" },
            { href: "/assenze", label: "Assenze" },
            { href: "/comunicazioni", label: "Comunicazioni" },
            { href: "/profilo", label: "Profilo" },
          ]
        : role === "trainer"
        ? [
            { href: "/preparazione", label: "Preparazione" },
            { href: "/orario", label: "Orario" },
            { href: "/assenze", label: "Assenze" },
            { href: "/comunicazioni", label: "Comunicazioni" },
            { href: "/profilo", label: "Profilo" },
          ]
        : role === "pending"
        ? [
            { href: "/attesa", label: "Richiesta" },
            { href: "/profilo", label: "Profilo" },
          ]
        : [
            { href: "/presenze", label: "Presenze" },
            { href: "/orario", label: "Orario" },
            { href: "/comunicazioni", label: "Comunicazioni" },
            { href: "/profilo", label: "Profilo" },
          ];

  return (
    <LangProvider lang={await getLang()}>
      <NavMenu links={links} badges={{ "/comunicazioni": unread ?? 0, "/admin/utenti": requests ?? 0 }} signOut={signOut} />
    </LangProvider>
  );
}
