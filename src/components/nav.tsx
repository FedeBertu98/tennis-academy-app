import { NavMenu } from "./nav-menu";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";
import type { Role } from "@/lib/types";

export async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single<{ role: Role }>();
  const role = data?.role ?? "athlete";

  const links =
    role === "admin"
      ? [
          { href: "/admin", label: "Disponibili" },
          { href: "/admin/orario", label: "Orario" },
          { href: "/admin/campi", label: "Campi" },
          { href: "/admin/utenti", label: "Utenti" },
          { href: "/admin/impostazioni", label: "Impostazioni" },
          { href: "/profilo", label: "Profilo" },
        ]
      : role === "coach"
        ? [
            { href: "/orario", label: "Orario" },
            { href: "/profilo", label: "Profilo" },
          ]
        : [
            { href: "/presenze", label: "Presenze" },
            { href: "/orario", label: "Orario" },
            { href: "/profilo", label: "Profilo" },
          ];

  return <NavMenu links={links} signOut={signOut} />;
}
