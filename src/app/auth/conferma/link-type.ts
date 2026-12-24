/** Tipi di link che mandiamo via email: conferma dell'account e nuova password. */
export type LinkType = "email" | "recovery";

export function isLinkType(v: unknown): v is LinkType {
  return v === "email" || v === "recovery";
}
