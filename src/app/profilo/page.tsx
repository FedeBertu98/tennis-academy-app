import { Suspense } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/types";
import { ProfileForm } from "./profile-form";
import { PushToggle } from "@/components/push-toggle";
import { PasswordForm } from "@/components/password-form";

export default function ProfiloPage({ searchParams }: PageProps<"/profilo">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Il tuo profilo</h1>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/profilo">, "searchParams">) {
  const [profile, sp] = await Promise.all([getCurrentProfile(), searchParams]);
  return (
    <>
      {sp.benvenuto && (
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
          Benvenuto! Completa i tuoi dati per iniziare a segnare le presenze.
        </p>
      )}
      <p className="text-sm text-stone-600">
        {profile.email} · {ROLE_LABEL[profile.role]}
      </p>
      <PushToggle />
      <ProfileForm profile={profile} />
      <PasswordForm />
    </>
  );
}
