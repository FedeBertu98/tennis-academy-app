/** Tipi di link che mandiamo via email: conferma dell'account, nuova password e cambio email. */
export type LinkType = "email" | "recovery" | "email_change";

export function isLinkType(v: unknown): v is LinkType {
  return v === "email" || v === "recovery" || v === "email_change";
}
