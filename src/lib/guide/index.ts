import type { Role } from "@/lib/types";
import { adminGuide } from "./admin";
import { athleteGuide } from "./athlete";
import { coachGuide } from "./coach";
import { trainerGuide } from "./trainer";
import type { GuideSection } from "./types";

/** Ruoli che hanno una guida: chi aspetta l'approvazione la trova dopo. */
export type GuideRole = Exclude<Role, "pending">;

export const GUIDES: Record<GuideRole, GuideSection[]> = {
  athlete: athleteGuide,
  coach: coachGuide,
  trainer: trainerGuide,
  admin: adminGuide,
};

export function isGuideRole(v: unknown): v is GuideRole {
  return typeof v === "string" && Object.hasOwn(GUIDES, v);
}
