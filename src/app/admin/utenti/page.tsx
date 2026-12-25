import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fullProfiles } from "@/lib/full-profiles";
import { inactiveIds } from "@/lib/inactive";
import { rankingLabel } from "@/lib/ranking";
import type { Profile } from "@/lib/types";
import { UsersList, type UserRow } from "./users-list";

export default function UtentiPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold"><T k="Utenti" /></h1>
          <p className="text-sm text-stone-600"><T k="Tocca un nome per modificarne dati, classifica, ruolo o password." /></p>
        </div>
        <Link href="/admin/utenti/nuovo" className="btn">＋ <T k="Nuovo utente" /></Link>
      </div>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
      <p className="text-xs text-stone-500"><T k="🔔 notifiche attive · 🔕 notifiche non attive (non riceve promemoria né avvisi di pubblicazione)" /></p>
    </div>
  );
}

async function Content() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = await fullProfiles(supabase, (profiles) =>
    profiles.select("id, role, first_name, last_name, email, phone, birth_date, ranking_type, ranking_value, sex").returns<Profile[]>(),
  );
  const users = data ?? [];
  // chi ha attivato le notifiche (lettura con chiave di servizio: ognuno vede solo le proprie)
  const admin = createAdminClient();
  const { data: subs } = admin ? await admin.from("push_subscriptions").select("user_id") : { data: null };
  const off = await inactiveIds(supabase);
  const withPush = subs ? new Set(subs.map((s) => s.user_id as string)) : null;
  const rows: UserRow[] = users
    .map((u) => ({
      id: u.id,
      role: u.role,
      name: `${u.last_name} ${u.first_name}`.trim(),
      email: u.email,
      phone: u.phone,
      ranking: rankingLabel(u.ranking_type, u.ranking_value),
      sex: u.sex,
      inactive: off.has(u.id),
      push: withPush && withPush.has(u.id),
    }))
    .sort((a, b) => Number(a.inactive) - Number(b.inactive) || a.name.localeCompare(b.name, "it"));

  return <UsersList users={rows} />;
}
