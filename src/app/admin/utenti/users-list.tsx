"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useLang, useT } from "@/components/lang";
import { formatDay } from "@/lib/dates";
import type { Key } from "@/lib/i18n";
import type { Stage } from "@/lib/stage";
import { ROLE_LABEL, type Role, type Sex } from "@/lib/types";

export type UserRow = {
  id: string;
  role: Role;
  name: string;
  email: string | null;
  phone: string | null;
  ranking: string;
  sex: Sex | null;
  /** ha qualche funzione da admin */
  permissions: boolean;
  inactive: boolean;
  stage: Stage | null;
  /** solo se in scadenza o scaduto */
  contract: { status: "expiring" | "expired"; to: string } | null;
  /** notifiche attive; null se non si può sapere */
  push: boolean | null;
};

const PAGE_SIZE = 20;

/** Gli atleti in stage hanno un gruppo a parte. */
type Group = Role | "stage";
const groupOf = (u: UserRow): Group => (u.stage ? "stage" : u.role);

const TABS: { role: Group; title: Key }[] = [
  { role: "athlete", title: "Atleti" },
  { role: "stage", title: "Stage" },
  { role: "coach", title: "Allenatori" },
  { role: "trainer", title: "Preparatori fisici" },
  { role: "admin", title: "Amministratori" },
];

/** Minuscole e senza accenti, così "nicolo" trova "Nicolò". */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Un ruolo e una pagina alla volta; la ricerca invece guarda tra tutti gli utenti. */
export function UsersList({ users }: { users: UserRow[] }) {
  const t = useT();
  const lang = useLang();
  const short = (day: string) => formatDay(day, lang, { weekday: undefined, month: "short" });
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Group>("athlete");
  const [page, setPage] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  const words = plain(query).split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const list = users.filter((u) => {
    if (!searching) return groupOf(u) === role;
    const text = plain(`${u.name} ${u.email ?? ""} ${u.phone ?? ""}`);
    return words.every((w) => text.includes(w));
  });
  // dopo un'eliminazione la pagina aperta potrebbe non esistere più
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const start = current * PAGE_SIZE;
  const shown = list.slice(start, start + PAGE_SIZE);

  function goTo(next: number) {
    setPage(next);
    top.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div ref={top} className="card scroll-mt-2 space-y-3">
      <input
        type="search"
        className="input"
        placeholder={t("Cerca per nome")}
        aria-label={t("Cerca per nome")}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(0);
        }}
      />
      {!searching && (
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.role}
              type="button"
              aria-pressed={role === tab.role}
              onClick={() => {
                setRole(tab.role);
                setPage(0);
              }}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                role === tab.role ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white hover:bg-stone-100"
              }`}
            >
              {t(tab.title)} {users.filter((u) => groupOf(u) === tab.role).length}
            </button>
          ))}
        </div>
      )}
      {list.length === 0 ? (
        <p className="text-sm text-stone-600">{t("Nessun utente trovato.")}</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {shown.map((u) => (
            <li key={u.id}>
              <Link
                href={`/admin/utenti/${u.id}`}
                className={`flex min-h-10 items-center gap-2 py-1.5 text-sm hover:bg-stone-50 ${u.inactive ? "opacity-50" : ""}`}
              >
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2">
                  <span className="block font-medium break-words">
                    {u.name || <span className="text-stone-400">{t("(senza nome)")}</span>}
                  </span>
                  {/* sul cellulare i contatti si leggono nella scheda, salvo per chi non ha ancora un nome */}
                  <span className={`truncate text-xs text-stone-500 ${u.name ? "hidden sm:block" : "block"}`}>{u.email}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs">
                  {searching && u.role !== "athlete" && <span className="text-stone-600">{t(ROLE_LABEL[u.role])}</span>}
                  {u.stage && (
                    <span className="rounded bg-sky-50 px-1.5 py-0.5 whitespace-nowrap text-sky-900">
                      {searching && `${t("Stage")} `}{short(u.stage.from)} – {short(u.stage.to)}
                    </span>
                  )}
                  {u.contract && !u.inactive && (
                    <span
                      className={`rounded px-1.5 py-0.5 ${u.contract.status === "expired" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}
                    >
                      {t(u.contract.status === "expired" ? "contratto scaduto" : "contratto fino al {day}", { day: short(u.contract.to) })}
                    </span>
                  )}
                  {u.permissions && <span className="rounded bg-gold-100 px-1.5 py-0.5 text-brand-900">{t("con permessi")}</span>}
                  {u.inactive && <span className="rounded bg-stone-200 px-1.5 py-0.5 font-semibold">{t("disattivato")}</span>}
                  {u.role === "athlete" && !u.sex && <span className="text-amber-700">{t("profilo incompleto")}</span>}
                  {u.sex && <span className="rounded bg-stone-100 px-1.5 py-0.5">{u.sex}</span>}
                  {u.role === "athlete" && <span className="max-w-36 rounded bg-stone-100 px-1.5 py-0.5 sm:max-w-none">{u.ranking}</span>}
                  {u.push !== null && (
                    <span title={t(u.push ? "Notifiche attive" : "Notifiche non attive")}>{u.push ? "🔔" : "🔕"}</span>
                  )}
                  <span className="text-stone-400">›</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <button type="button" className="btn-secondary px-3 whitespace-nowrap" disabled={current === 0} onClick={() => goTo(current - 1)}>
            ‹ {t("Precedenti")}
          </button>
          <span className="whitespace-nowrap text-stone-600 tabular-nums">
            {t("{from}–{to} di {tot}", { from: start + 1, to: start + shown.length, tot: list.length })}
          </span>
          <button type="button" className="btn-secondary px-3 whitespace-nowrap" disabled={current === pages - 1} onClick={() => goTo(current + 1)}>
            {t("Successivi")} ›
          </button>
        </div>
      )}
      {!searching && list.length > 0 && list[0].push !== null && (
        <p className="text-xs text-stone-500">
          {t("Notifiche attive")}: {list.filter((u) => u.push).length}/{list.filter((u) => !u.inactive).length}
        </p>
      )}
    </div>
  );
}
