import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { rankingLabel } from "@/lib/ranking";
import { ROLE_LABEL, type Profile, type Role } from "@/lib/types";
import { changeRole } from "./actions";

export default function UtentiPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Utenti</h1>
        <p className="text-sm text-stone-600">
          Chi si registra è atleta. Da qui puoi rendere qualcuno allenatore o amministratore.
        </p>
      </div>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const me = await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, role, first_name, last_name, email, phone, birth_date, ranking_type, ranking_value, preferred_surface")
    .order("last_name")
    .returns<Profile[]>();
  const users = data ?? [];
  const groups: Role[] = ["coach", "athlete", "admin"];

  return (
    <div className="space-y-4">
      {groups.map((role) => {
        const list = users.filter((u) => u.role === role);
        return (
          <section key={role} className="card">
            <h2 className="mb-2 font-semibold">
              {role === "athlete" ? "Atleti" : role === "coach" ? "Allenatori" : "Amministratori"}{" "}
              <span className="text-stone-500">({list.length})</span>
            </h2>
            <ul className="divide-y divide-stone-100">
              {list.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <div className="font-medium">
                      {u.last_name} {u.first_name}
                      {role === "athlete" && (
                        <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs text-stone-700">
                          {rankingLabel(u.ranking_type, u.ranking_value)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-500">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ""}
                    </div>
                  </div>
                  {u.id !== me.id && (
                    <form action={changeRole} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className="input w-auto py-1 text-sm">
                        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                        ))}
                      </select>
                      <button className="btn-secondary py-1 text-xs">Salva</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
