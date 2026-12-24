import "server-only";
import { headers } from "next/headers";

/** Indirizzo pubblico dell'app, da usare nei link inviati via email. */
export async function siteOrigin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
