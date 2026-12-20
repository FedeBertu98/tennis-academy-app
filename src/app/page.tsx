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

async function HomeRedirect(): Promise<React.ReactNode> {
  const profile = await getCurrentProfile();
  if (!isProfileComplete(profile)) redirect("/profilo?benvenuto=1");
  if (profile.role === "admin") redirect("/admin");
  if (profile.role === "athlete") redirect("/presenze");
  redirect("/orario");
  return null;
}
