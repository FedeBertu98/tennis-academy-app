import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL, type Profile, type Role } from "@/lib/types";
import { ProfileForm } from "@/app/profilo/profile-form";
import { adminDeleteUser, adminUpdateProfile, changeRole } from "../actions";
import { SetPasswordForm } from "../admin-forms";
import { ConfirmButton } from "@/components/confirm-button";

export default function UtentePage({ params }: PageProps<"/admin/utenti/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/admin/utenti" className="text-sm text-brand-800 underline">← Utenti</Link>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/admin/utenti/[id]">, "params">) {
  const me = await requireRole("admin");
  const { id } = await params;
  const supabase = await createClient();
  const { data: u } = await supabase
    .from("profiles")
    .select("id, role, first_name, last_name, email, phone, birth_date, ranking_type, ranking_value, sex")
    .eq("id", id)
    .maybeSingle<Profile>();
  if (!u) notFound();

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">{u.last_name} {u.first_name}</h1>
        <p className="text-sm text-stone-600">{u.email}</p>
      </div>

      {u.id !== me.id && (
        <form action={changeRole} className="card flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="id" value={u.id} />
          <span className="font-semibold">Ruolo</span>
          <select name="role" defaultValue={u.role} className="input w-auto py-1">
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]}</option>
            ))}
          </select>
          <button className="btn-secondary py-1">Salva ruolo</button>
        </form>
      )}

      <ProfileForm profile={u} action={adminUpdateProfile} forAdmin />
      <SetPasswordForm id={u.id} />

      {u.id !== me.id && (
        <form action={adminDeleteUser} className="card space-y-2 border-red-200">
          <h2 className="font-semibold text-red-800">Elimina account</h2>
          <p className="text-sm text-stone-600">
            Elimina l&apos;account, il profilo e le presenze. Gli orari già pubblicati restano invariati. Non si
            può annullare.
          </p>
          <input type="hidden" name="id" value={u.id} />
          <ConfirmButton message={`Eliminare definitivamente ${u.first_name} ${u.last_name}?`} className="btn bg-red-700 hover:bg-red-800">
            Elimina account
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
