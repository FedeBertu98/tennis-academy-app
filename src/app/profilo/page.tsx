import { Suspense } from "react";
import Link from "next/link";
import { getSignedInProfile } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/types";
import { Loading, T } from "@/components/lang";
import { LanguageSwitch } from "@/components/language-switch";
import { ProfileForm } from "./profile-form";
import { PushToggle } from "@/components/push-toggle";
import { EmailForm } from "@/components/email-form";
import { PasswordForm } from "@/components/password-form";

export default function ProfiloPage({ searchParams }: PageProps<"/profilo">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold"><T k="Il tuo profilo" /></h1>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/profilo">, "searchParams">) {
  const [profile, sp] = await Promise.all([getSignedInProfile(), searchParams]);
  return (
    <>
      {sp.benvenuto && (
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
          <T k="Benvenuto! Completa i tuoi dati per iniziare a segnare le presenze." />
        </p>
      )}
      {sp.email && (
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
          <T k="Email aggiornata ✓ Da ora accedi con il nuovo indirizzo. La password resta la stessa." />
        </p>
      )}
      <p className="text-sm text-stone-600">
        {profile.email} · <T k={ROLE_LABEL[profile.role]} />
      </p>
      {profile.role !== "pending" && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold"><T k="Guida" /></h2>
            <p className="text-sm text-stone-600"><T k="Come si usa l'app: istruzioni brevi, un argomento alla volta." /></p>
          </div>
          <Link href="/profilo/guida" className="btn-secondary"><T k="Apri la guida" /></Link>
        </section>
      )}
      <section className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold"><T k="Lingua" /></h2>
          <p className="text-sm text-stone-600"><T k="Vale per l'app e per le notifiche che ricevi." /></p>
        </div>
        <LanguageSwitch />
      </section>
      {profile.role !== "pending" && <PushToggle />}
      <ProfileForm profile={profile} />
      <EmailForm />
      <PasswordForm />
    </>
  );
}
