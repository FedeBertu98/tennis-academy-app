"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Key } from "@/lib/i18n";
import { useT } from "./lang";

/** "short" sostituisce il nome nel menu in riga, dove quello intero andrebbe a capo */
type NavLink = { href: string; label: Key; short?: Key };

function isActive(pathname: string, href: string, all: NavLink[]) {
  if (pathname === href) return true;
  if (!pathname.startsWith(href + "/")) return false;
  // evita che "/admin" risulti attivo anche su "/admin/orario"
  return !all.some((l) => l.href !== href && l.href.startsWith(href) && pathname.startsWith(l.href));
}

export function NavMenu({
  links,
  badges,
  signOut,
}: {
  links: NavLink[];
  /** numero da mostrare accanto a una voce: ciò che è da leggere o da approvare in quella pagina */
  badges: Record<string, number>;
  signOut: () => Promise<void>;
}) {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = links.find((l) => isActive(pathname, l.href, links));

  // con tante voci la riga non sta sotto i 1280px: lì resta il menu a comparsa
  const many = links.length > 9;

  return (
    <>
      {/* Schermi larghi: menu in riga */}
      <nav className={`hidden items-center text-sm ${many ? "gap-3 xl:flex" : "gap-4 lg:flex"}`}>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={
              isActive(pathname, l.href, links)
                ? "font-semibold text-gold-200 underline decoration-gold-500 decoration-2 underline-offset-[6px]"
                : "hover:underline"
            }
          >
            {t(l.short ?? l.label)}
            <Badge href={l.href} n={badges[l.href]} />
          </Link>
        ))}
        <form action={signOut}>
          <button className="rounded-md bg-brand-600 px-2 py-1 hover:bg-brand-500">
            {t("Esci")}
          </button>
        </form>
      </nav>

      {/* Cellulare: bottone che apre/chiude il menu */}
      <div className={many ? "xl:hidden" : "lg:hidden"}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={t(open ? "Chiudi menu" : "Apri menu")}
          className="flex items-center gap-2 rounded-md bg-brand-600 px-3 py-1.5 text-sm"
        >
          {current && <span>{t(current.label)}</span>}
          {!open && <Badge n={links.reduce((sum, l) => sum + (badges[l.href] ?? 0), 0)} />}
          <span className="text-lg leading-none">{open ? "✕" : "☰"}</span>
        </button>

        {open && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/30"
              onClick={() => setOpen(false)}
              aria-hidden
            />
            <nav className="absolute inset-x-0 top-full z-50 border-t border-brand-600 bg-brand-700 shadow-lg">
              <ul className="mx-auto max-w-3xl px-2 py-2">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className={`block rounded-md px-3 py-3 text-base ${
                        isActive(pathname, l.href, links)
                          ? "bg-brand-600 font-semibold text-gold-200 border-l-4 border-gold-500"
                          : "hover:bg-brand-600"
                      }`}
                    >
                      {t(l.label)}
                      <Badge href={l.href} n={badges[l.href]} />
                    </Link>
                  </li>
                ))}
                <li className="mt-1 border-t border-brand-600 pt-2">
                  <form action={signOut}>
                    <button className="block w-full rounded-md px-3 py-3 text-left text-base text-brand-200 hover:bg-brand-600">
                      {t("Esci")}
                    </button>
                  </form>
                </li>
              </ul>
            </nav>
          </>
        )}
      </div>
    </>
  );
}

/** Senza href è il totale di tutte le voci. */
function Badge({ href, n }: { href?: string; n?: number }) {
  const t = useT();
  if (!n) return null;
  return (
    <span
      className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-xs font-bold text-brand-900"
      aria-label={t(!href ? "Novità: {n}" : href.startsWith("/admin") ? "{n} da approvare" : "{n} da leggere", { n })}
    >
      {n}
    </span>
  );
}
