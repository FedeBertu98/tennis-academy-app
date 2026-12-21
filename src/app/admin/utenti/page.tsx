import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { inactiveIds } from "@/lib/inactive";
import { rankingLabel } from "@/lib/ranking";
import type { Profile, Role } from "@/lib/types";

export default function UtentiPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Utenti</h1>
          <p className="text-sm text-stone-600">Tocca un nome per modificarne dati, classifica, ruolo o password.</p>
          <p className="text-xs text-stone-500">🔔 notifiche attive · 🔕 notifiche non attive (non riceve promemoria né avvisi di pubblicazione)</p>
        </div>
        <Link href="/admin/utenti/nuovo" className="btn">＋ Nuovo utente</Link>
      </div>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, role, first_name, last_name, email, phone, birth_date, ranking_type, ranking_value, sex")
    .order("last_name")
    .returns<Profile[]>();
  const users = data ?? [];
  // chi ha attivato le notifiche (lettura con chiave di servizio: ognuno vede solo le proprie)
  const admin = createAdminClient();
  const { data: subs } = admin ? await admin.from("push_subscriptions").select("user_id") : { data: null };
  const off = await inactiveIds(supabase);
  const withPush = subs ? new Set(subs.map((s) => s.user_id as string)) : null;
  const groups: { role: Role; title: string }[] = [
    { role: "athlete", title: "Atleti" },
    { role: "coach", title: "Allenatori" },
    { role: "admin", title: "Amministratori" },
  ];

  return (
    <div className="space-y-4">
      {groups.map(({ role, title }) => {
        const list = users.filter((u) => u.role === role).sort((a, b) => Number(off.has(a.id)) - Number(off.has(b.id)));
        return (
          <section key={role} className="card">
            <h2 className="mb-2 font-semibold">
              {title} <span className="text-stone-500">({list.length})</span>
              {withPush && list.length > 0 && (
                <span className="ml-2 text-xs font-normal text-stone-500">
                  🔔 {list.filter((u) => withPush.has(u.id)).length}/{list.filter((u) => !off.has(u.id)).length}
                </span>
              )}
            </h2>
            <ul className="divide-y divide-stone-100">
              {list.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/utenti/${u.id}`} className={`flex items-center justify-between gap-2 py-2 text-sm hover:bg-stone-50 ${off.has(u.id) ? "opacity-50" : ""}`}>
                    <div>
                      <div className="font-medium">
                        {u.last_name} {u.first_name}
                        {!u.first_name && !u.last_name && <span className="text-stone-400">(senza nome)</span>}
                      </div>
                      <div className="text-xs text-stone-500">{u.email}{u.phone ? ` · ${u.phone}` : ""}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 text-xs">
                      {off.has(u.id) && <span className="rounded bg-stone-200 px-1.5 py-0.5 font-semibold">disattivato</span>}
                      {withPush && (
                        <span title={withPush.has(u.id) ? "Notifiche attive" : "Notifiche non attive"}>
                          {withPush.has(u.id) ? "🔔" : "🔕"}
                        </span>
                      )}
                      {u.sex && <span className="rounded bg-stone-100 px-1.5 py-0.5">{u.sex}</span>}
                      {role === "athlete" && (
                        <span className="rounded bg-stone-100 px-1.5 py-0.5">{rankingLabel(u.ranking_type, u.ranking_value)}</span>
                      )}
                      {role === "athlete" && !u.sex && <span className="text-amber-700">profilo incompleto</span>}
                      <span className="text-stone-400">›</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
