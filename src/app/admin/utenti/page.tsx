import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { fullProfiles } from "@/lib/full-profiles";
import { inactiveIds } from "@/lib/inactive";
import { contractStatus, loadContracts, type Contract } from "@/lib/contracts";
import { loadStages } from "@/lib/stage";
import { rankingLabel } from "@/lib/ranking";
import { isRequestableRole, type Profile } from "@/lib/types";
import { StaffRequests, type StaffRequest } from "./staff-requests";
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
    profiles.select("id, role, first_name, last_name, email, phone, birth_date, ranking_fitp, ranking_int, utr, sex, permissions").returns<Profile[]>(),
  );
  const users = data ?? [];
  // chi ha attivato le notifiche (lettura con chiave di servizio: ognuno vede solo le proprie)
  const admin = createAdminClient();
  const { data: subs } = admin ? await admin.from("push_subscriptions").select("user_id") : { data: null };
  const [off, stages, contracts] = await Promise.all([inactiveIds(supabase), loadStages(supabase), loadContracts(supabase)]);
  const withPush = subs ? new Set(subs.map((s) => s.user_id as string)) : null;
  const rows: UserRow[] = users
    .map((u) => ({
      id: u.id,
      role: u.role,
      name: `${u.last_name} ${u.first_name}`.trim(),
      email: u.email,
      phone: u.phone,
      ranking: rankingLabel(u),
      sex: u.sex,
      permissions: u.permissions.length > 0,
      inactive: off.has(u.id),
      stage: stages.get(u.id) ?? null,
      contract: contractOf(contracts?.get(u.id)),
      push: withPush && withPush.has(u.id),
    }))
    .sort((a, b) => Number(a.inactive) - Number(b.inactive) || a.name.localeCompare(b.name, "it"));

  const requests = await staffRequests(users, supabase, admin);

  return (
    <>
      <StaffRequests items={requests} />
      <UsersList users={rows} />
    </>
  );
}

/** Nell'elenco si segnalano solo i contratti in scadenza o scaduti. */
function contractOf(contract: Contract | undefined): UserRow["contract"] {
  const status = contract && contractStatus(contract);
  return contract && (status === "expiring" || status === "expired") ? { status, to: contract.to } : null;
}

/** Chi si è registrato come allenatore o preparatore e aspetta una risposta, dal più vecchio. */
async function staffRequests(users: Profile[], db: SupabaseClient, admin: SupabaseClient | null): Promise<StaffRequest[]> {
  if (!users.some((u) => u.role === "pending")) return [];
  const { data } = await db.from("profiles").select("id, requested_role").eq("role", "pending").order("created_at");
  const items = await Promise.all(
    (data ?? []).map(async ({ id, requested_role }) => {
      const user = users.find((u) => u.id === id);
      if (!user || !isRequestableRole(requested_role)) return null;
      const { data: account } = admin ? await admin.auth.admin.getUserById(id) : { data: null };
      return {
        id: user.id,
        name: `${user.last_name} ${user.first_name}`.trim(),
        email: user.email,
        role: requested_role,
        confirmed: !account?.user || Boolean(account.user.email_confirmed_at),
      };
    }),
  );
  return items.filter((r) => r !== null);
}
