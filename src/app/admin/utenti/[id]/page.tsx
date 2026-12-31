import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { Loading, T } from "@/components/lang";
import { requestedRole } from "@/lib/staff-requests";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { ASSIGNABLE_ROLES, ROLE_LABEL, type Profile } from "@/lib/types";
import { ProfileForm } from "@/app/profilo/profile-form";
import { adminDeleteUser, adminUpdateProfile, changeRole, setUserActive } from "../actions";
import { fullProfiles } from "@/lib/full-profiles";
import { inactiveIds } from "@/lib/inactive";
import { loadCoachGroups } from "@/lib/coach-groups";
import { loadCoachChoices } from "@/lib/preferred-coaches";
import { contractStatus, loadContracts } from "@/lib/contracts";
import { loadStages } from "@/lib/stage";
import { loadWeeklyLimit } from "@/lib/weekly-limits";
import { CoachGroupsForm } from "../coach-groups-form";
import { ContractForm } from "../contract-form";
import { SetEmailForm, SetPasswordForm } from "../admin-forms";
import { PermissionsForm } from "../permissions-form";
import { PreferredCoachesForm } from "../preferred-coaches-form";
import { StageCard } from "../stage-forms";
import { WeeklyLimitForm } from "../weekly-limit-form";
import { ConfirmButton } from "@/components/confirm-button";

export default function UtentePage({ params }: PageProps<"/admin/utenti/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/admin/utenti" className="text-sm text-brand-800 underline">← <T k="Utenti" /></Link>
      <Suspense fallback={<Loading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/admin/utenti/[id]">, "params">) {
  const me = await requireRole("admin");
  const t = await getT();
  const { id } = await params;
  const supabase = await createClient();
  const { data: u } = await fullProfiles(supabase, (profiles) =>
    profiles.select("id, role, first_name, last_name, email, phone, birth_date, ranking_fitp, ranking_int, utr, sex, permissions").eq("id", id).maybeSingle<Profile>(),
  );
  if (!u) notFound();
  // chi aspetta l'approvazione trova già proposto il ruolo che ha chiesto
  const requested = u.role === "pending" ? await requestedRole(supabase, u.id) : null;
  const [off, stages, contracts, weekly, coaches, groups] = await Promise.all([
    inactiveIds(supabase),
    loadStages(supabase, u.id),
    u.role === "athlete" ? loadContracts(supabase, u.id) : null,
    u.role === "athlete" ? loadWeeklyLimit(supabase, u.id) : null,
    u.role === "athlete" ? loadCoachChoices(supabase, u.id) : null,
    // anche gli admin possono allenare
    u.role === "coach" || u.role === "admin" ? loadCoachGroups(supabase, u.id) : null,
  ]);
  const inactive = off.has(u.id);
  const contract = contracts?.get(u.id) ?? null;

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">{u.last_name} {u.first_name}</h1>
        <p className="text-sm text-stone-600">{u.email}</p>
        {u.role === "athlete" && (
          <Link href={`/admin/statistiche/${u.id}`} className="text-sm text-brand-800 underline">{t("Vedi le statistiche")}</Link>
        )}
        {inactive && (
          <p className="mt-1 inline-block rounded bg-stone-200 px-2 py-0.5 text-xs font-semibold text-stone-700">{t("Disattivato")}</p>
        )}
      </div>

      {u.id !== me.id && (
        <form action={setUserActive} className="card space-y-2">
          <h2 className="font-semibold">{t(inactive ? "Account disattivato" : "Account attivo")}</h2>
          <p className="text-sm text-stone-600">
            {t(inactive
              ? "Non può accedere, non riceve notifiche e non compare tra gli atleti o gli allenatori da assegnare. Dati e storico restano salvati."
              : "Disattivandolo non potrà più accedere, non riceverà notifiche e non comparirà tra gli atleti o gli allenatori da assegnare. Dati e storico restano salvati e puoi riattivarlo quando vuoi.")}
          </p>
          <input type="hidden" name="id" value={u.id} />
          <input type="hidden" name="active" value={inactive ? "1" : "0"} />
          <button className={inactive ? "btn" : "btn-secondary"}>{t(inactive ? "Riattiva account" : "Disattiva account")}</button>
        </form>
      )}

      {contracts && <ContractForm id={u.id} contract={contract} status={contract && contractStatus(contract)} />}

      {weekly && <WeeklyLimitForm id={u.id} max={weekly.max} />}

      {u.role === "athlete" && <StageCard id={u.id} stage={stages.get(u.id) ?? null} inactive={inactive} />}

      {u.id !== me.id && (
        <form action={changeRole} className="card flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="id" value={u.id} />
          <span className="font-semibold">{t("Ruolo")}</span>
          <select key={u.role} name="role" defaultValue={requested ?? u.role} className="input w-auto py-1">
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>{t(ROLE_LABEL[r])}</option>
            ))}
          </select>
          <button className="btn-secondary py-1">{t(u.role === "pending" ? "Approva con questo ruolo" : "Salva ruolo")}</button>
          {requested && (
            <p className="w-full text-stone-600">{t("In attesa di approvazione. Ruolo richiesto: {role}", { role: t(ROLE_LABEL[requested]) })}</p>
          )}
        </form>
      )}

      {(u.role === "coach" || u.role === "trainer") && <PermissionsForm id={u.id} permissions={u.permissions} />}

      {coaches && <PreferredCoachesForm id={u.id} coaches={coaches} />}

      {groups && <CoachGroupsForm id={u.id} groups={groups} />}

      <ProfileForm profile={u} action={adminUpdateProfile} forAdmin />
      <SetEmailForm id={u.id} email={u.email} />
      <SetPasswordForm id={u.id} />

      {u.id !== me.id && (
        <form action={adminDeleteUser} className="card space-y-2 border-red-200">
          <h2 className="font-semibold text-red-800">{t("Elimina account")}</h2>
          <p className="text-sm text-stone-600">
            {t("Elimina l'account, il profilo e le presenze. Gli orari già pubblicati restano invariati. Non si può annullare.")}
          </p>
          <input type="hidden" name="id" value={u.id} />
          <ConfirmButton message={t("Eliminare definitivamente {name}?", { name: `${u.first_name} ${u.last_name}` })} className="btn bg-red-700 text-white hover:bg-red-800">
            {t("Elimina account")}
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
