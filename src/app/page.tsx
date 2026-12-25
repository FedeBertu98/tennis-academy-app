import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loading } from "@/components/lang";
import { getCurrentProfile, isProfileComplete } from "@/lib/auth";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeRedirect />
    </Suspense>
  );
}

async function HomeRedirect(): Promise<React.ReactNode> {
  const profile = await getCurrentProfile();
  if (!isProfileComplete(profile)) redirect("/profilo?benvenuto=1");
  if (profile.role === "admin") redirect("/admin");
  if (profile.role === "athlete") redirect("/presenze");
  if (profile.role === "trainer") redirect("/preparazione");
  redirect("/orario");
  return null;
}
