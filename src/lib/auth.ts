import "server-only";
import { redirect } from "next/navigation";
import { fullProfiles } from "./full-profiles";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

/** Utente loggato + profilo, anche se in attesa di approvazione. Reindirizza al login se manca. */
export async function getSignedInProfile(): Promise<Profile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await fullProfiles(supabase, (profiles) =>
    profiles.select("id, role, first_name, last_name, email, phone, birth_date, ranking_fitp, ranking_int, utr, sex").eq("id", user.id).single<Profile>(),
  );
  if (!profile) redirect("/login");
  return profile;
}

/** Come getSignedInProfile, ma chi è in attesa di approvazione vede solo la pagina di attesa. */
export async function getCurrentProfile(): Promise<Profile> {
  const profile = await getSignedInProfile();
  if (profile.role === "pending") redirect("/attesa");
  return profile;
}

/** Come getCurrentProfile, ma rimanda alla home se il ruolo non è ammesso. */
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!roles.includes(profile.role)) redirect("/");
  return profile;
}

export function isProfileComplete(p: Profile) {
  return Boolean(
    p.first_name &&
      p.last_name &&
      (p.role !== "athlete" || (p.birth_date && p.sex)),
  );
}
