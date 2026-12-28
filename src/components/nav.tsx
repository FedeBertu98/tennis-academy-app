import { AppBadge } from "./app-badge";
import { NavMenu } from "./nav-menu";
import { createClient } from "@/lib/supabase/server";
import { getLang } from "@/lib/i18n/server";
import type { Key } from "@/lib/i18n";
import { isCoaching } from "@/lib/coaching";
import { LangProvider } from "./lang";
import { signOut } from "@/app/actions";
import { fullProfiles } from "@/lib/full-profiles";
import { can, type Permission } from "@/lib/permissions";
import type { Profile } from "@/lib/types";

/** Novità di chi ha fatto l'accesso (funzione my_badges, migration 35). */
type Badges = { announcements: number; schedule: number; requests: number; registrations: number };

const GRANTED: { permission: Permission; href: string; label: Key }[] = [
  { permission: "schedule", href: "/admin", label: "Disponibili" },
  { permission: "schedule", href: "/admin/orario", label: "Componi orario" },
  { permission: "courts", href: "/admin/campi", label: "Campi" },
  { permission: "courts", href: "/admin/impostazioni", label: "Fasce standard" },
  { permission: "stats", href: "/admin/statistiche", label: "Statistiche" },
];

export async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return <AppBadge count={0} />;

  const [{ data }, { data: counts }] = await Promise.all([
    fullProfiles(supabase, (profiles) =>
      profiles.select("role, permissions").eq("id", user.id).single<Pick<Profile, "role" | "permissions">>(),
    ),
    supabase.rpc("my_badges").maybeSingle<Badges>(),
  ]);
  const role = data?.role ?? "athlete";

  const news = counts ?? { announcements: 0, schedule: 0, requests: 0, registrations: 0 };

  // L'admin trova i suoi allenamenti nel menu se allena anche lui, o se deve ancora vederne uno cambiato
  const coaching = role === "admin" && (news.schedule > 0 || (await isCoaching(supabase, user.id)));

  // funzioni da admin date a chi è nello staff, prima del profilo; assenze e comunicazioni stanno nelle pagine che ha già
  const granted = role === "coach" || role === "trainer" ? GRANTED.filter((g) => data && can(data, g.permission)) : [];

  const links: { href: string; label: Key; short?: Key }[] =
    role === "admin"
      ? [
          { href: "/admin", label: "Disponibili" },
          { href: "/admin/orario", label: "Orario" },
          ...(coaching ? [{ href: "/orario", label: "I miei allenamenti", short: "Allenamenti" } as const] : []),
          { href: "/programma", label: "Programma di allenamento", short: "Programma" },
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
            { href: "/programma", label: "Programma di allenamento", short: "Programma" },
            { href: "/assenze", label: "Assenze" },
            { href: "/comunicazioni", label: "Comunicazioni" },
            ...granted,
            { href: "/profilo", label: "Profilo" },
          ]
        : role === "trainer"
        ? [
            { href: "/preparazione", label: "Preparazione" },
            { href: "/orario", label: "Orario" },
            { href: "/programma", label: "Programma di allenamento", short: "Programma" },
            { href: "/assenze", label: "Assenze" },
            { href: "/comunicazioni", label: "Comunicazioni" },
            ...granted,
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
      <NavMenu
        links={links}
        badges={{
          "/comunicazioni": news.announcements,
          "/orario": news.schedule,
          "/admin": news.requests,
          "/admin/utenti": news.registrations,
        }}
        signOut={signOut}
      />
      {/* lo stesso totale che accompagna le notifiche (push_badges) */}
      <AppBadge count={news.announcements + news.schedule + news.requests + news.registrations} />
    </LangProvider>
  );
}
