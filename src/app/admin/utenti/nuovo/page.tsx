import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { T } from "@/components/lang";
import { CreateUserForm } from "../admin-forms";

export default function NuovoUtentePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/admin/utenti" className="text-sm text-brand-800 underline">← <T k="Utenti" /></Link>
      <h1 className="text-xl font-semibold"><T k="Nuovo utente" /></h1>
      <p className="text-sm text-stone-600">
        <T k="L'account è subito attivo, senza email di conferma. Comunica all'utente email e password temporanea: potrà cambiarla dal Profilo." />
      </p>
      <Suspense fallback={null}>
        <Guard />
      </Suspense>
    </div>
  );
}

async function Guard() {
  await requireRole("admin");
  return <CreateUserForm />;
}
