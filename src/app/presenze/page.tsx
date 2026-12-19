import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile, isProfileComplete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayISO } from "@/lib/dates";
import { AvailabilityList } from "./availability-list";

const DAYS_AHEAD = 14;

export default function PresenzePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Le tue presenze</h1>
        <p className="text-sm text-stone-600">
          Tocca le sessioni a cui parteciperai. Puoi segnarne anche più di una nello stesso giorno.
        </p>
      </div>
      <Suspense fallback={<p className="text-stone-500">Caricamento…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const profile = await getCurrentProfile();
  if (!isProfileComplete(profile)) redirect("/profilo?benvenuto=1");

  const today = todayISO();
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));

  const supabase = await createClient();
  const { data } = await supabase
    .from("availability")
    .select("day, slot")
    .eq("athlete_id", profile.id)
    .gte("day", today)
    .lte("day", days[days.length - 1]);

  const initial = (data ?? []).map((r) => `${r.day}|${r.slot}`);
  return <AvailabilityList days={days} initial={initial} />;
}
