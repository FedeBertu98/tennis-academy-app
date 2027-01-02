import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notifyAdmins } from "./notify-users";
import { ROLE_LABEL, isRequestableRole, type RequestableRole } from "./types";

/** Ruolo chiesto in registrazione da chi è ancora in attesa. */
export async function requestedRole(db: SupabaseClient, userId: string): Promise<RequestableRole | null> {
  const { data } = await db.from("profiles").select("requested_role").eq("id", userId).maybeSingle();
  return isRequestableRole(data?.requested_role) ? data.requested_role : null;
}

/**
 * Da chiamare quando un nuovo utente ha confermato l'email: avvisa gli admin, sia per un atleta
 * che entra subito sia per chi chiede un ruolo dello staff. Restituisce la pagina da cui iniziare.
 */
export async function welcomePath(db: SupabaseClient, userId: string): Promise<string> {
  const { data: me } = await db.from("profiles").select("role, first_name, last_name").eq("id", userId).maybeSingle();
  if (me?.role === "athlete")
    await notifyAdmins((t) => ({
      title: `👤 ${t("Nuovo atleta registrato")}`,
      body: t("{name} ha creato un account nell'app.", { name: `${me.first_name} ${me.last_name}` }),
      url: `/admin/utenti/${userId}`,
      ttl: 60 * 60 * 24 * 3,
    }));
  if (me?.role !== "pending") return "/profilo?benvenuto=1";
  const role = await requestedRole(db, userId);
  if (role)
    await notifyAdmins((t) => ({
      title: `👤 ${t("Nuova richiesta di registrazione")}`,
      body: t("{name} chiede di registrarsi come: {role}.", { name: `${me.first_name} ${me.last_name}`, role: t(ROLE_LABEL[role]) }),
      url: "/admin/utenti",
      ttl: 60 * 60 * 24 * 3,
    }));
  return "/attesa";
}
