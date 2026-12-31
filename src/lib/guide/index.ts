import type { Role } from "@/lib/types";
import { adminGuide } from "./admin";
import { athleteGuide } from "./athlete";
import { coachGuide } from "./coach";
import { trainerGuide } from "./trainer";
import { PERMISSIONS, type Permission } from "@/lib/permissions";
import type { GuideSection, Topic } from "./types";

/** Ruoli che hanno una guida: chi aspetta l'approvazione la trova dopo. */
export type GuideRole = Exclude<Role, "pending">;

export const GUIDES: Record<GuideRole, GuideSection[]> = {
  athlete: athleteGuide,
  coach: coachGuide,
  trainer: trainerGuide,
  admin: adminGuide,
};

/** Argomenti della guida degli admin utili a chi ha ricevuto un permesso. */
const PERMISSION_TOPICS: Record<Permission, string[]> = {
  schedule: [
    "disponibili", "richieste", "assenze-atleti", "ospiti", "classifiche-nc", "eccezioni",
    "comporre-orario", "avvisi-orario", "pubblicare", "annullare-pioggia", "non-riesco-a-pubblicare",
  ],
  announcements: ["inviare-comunicazione"],
  absences: ["assenze-staff"],
  stats: ["statistiche", "statistiche-compagni", "statistiche-preparazione"],
  courts: ["campi", "fasce-standard"],
};

/** Istruzioni in più per chi dello staff ha funzioni da admin, nell'ordine dei permessi. */
export function permissionTopics(permissions: Permission[]): Topic[] {
  const all = adminGuide.flatMap((s) => s.topics);
  return PERMISSIONS.filter((p) => permissions.includes(p)).flatMap((p) =>
    PERMISSION_TOPICS[p].flatMap((id) => all.filter((topic) => topic.id === id)),
  );
}

export function isGuideRole(v: unknown): v is GuideRole {
  return typeof v === "string" && Object.hasOwn(GUIDES, v);
}
