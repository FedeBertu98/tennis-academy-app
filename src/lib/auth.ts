import "server-only";
import { redirect } from "next/navigation";
import { fullProfiles } from "./full-profiles";
import { can, type Permission } from "./permissions";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

/** Sessione valida ma profilo non leggibile: il parametro evita che proxy.ts rimandi subito alla home. */
const NO_PROFILE_PATH = "/login?profilo=mancante";

/** Utente loggato + profilo, anche se in attesa di approvazione. Reindirizza al login se manca. */
export async function getSignedInProfile(): Promise<Profile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await fullProfiles(supabase, (profiles) =>
    profiles.select("id, role, first_name, last_name, email, phone, birth_date, ranking_fitp, ranking_int, utr, sex, permissions").eq("id", user.id).single<Profile>(),
  );
  if (!profile) redirect(NO_PROFILE_PATH);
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

/** Ammette gli admin e chi dello staff ha il permesso indicato; gli altri tornano alla home. */
export async function requirePermission(permission: Permission): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!can(profile, permission)) redirect("/");
  return profile;
}

export function isProfileComplete(p: Profile) {
  return Boolean(
    p.first_name &&
      p.last_name &&
      (p.role !== "athlete" || (p.birth_date && p.sex)),
  );
}
