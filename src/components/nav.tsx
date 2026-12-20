import Link from "next/link";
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

  return (
    <nav className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="hover:underline">
          {l.label}
        </Link>
      ))}
      <form action={signOut}>
        <button className="rounded-md bg-green-900/60 px-2 py-1 hover:bg-green-900">
          Esci
        </button>
      </form>
    </nav>
  );
}
