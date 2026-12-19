import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile, isProfileComplete } from "@/lib/auth";

export default function Home() {
  return (
    <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
      <HomeRedirect />
    </Suspense>
  );
}

async function HomeRedirect() {
  const profile = await getCurrentProfile();
  if (!isProfileComplete(profile)) redirect("/profilo?benvenuto=1");
  if (profile.role === "admin") redirect("/admin");
  if (profile.role === "athlete") redirect("/presenze");

  return (
    <div className="card">
      <h1 className="text-lg font-semibold">Ciao {profile.first_name}!</h1>
      <p className="mt-2 text-stone-600">
        Qui vedrai le sessioni che ti vengono assegnate, appena l&apos;orario
        verrà pubblicato.
      </p>
    </div>
  );
}
