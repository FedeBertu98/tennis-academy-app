import type { Lang } from "@/lib/i18n";
import { privacyEn } from "./en";
import { privacyIt } from "./it";
import type { PrivacyText } from "./types";

/** Data mostrata in cima alla pagina: va cambiata a ogni modifica del testo, nelle due lingue. */
export const PRIVACY_UPDATED = "2026-12-31";

export const PRIVACY: Record<Lang, PrivacyText> = { it: privacyIt, en: privacyEn };
