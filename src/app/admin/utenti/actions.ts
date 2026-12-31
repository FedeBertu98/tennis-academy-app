"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { translateKnown } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { authError } from "@/lib/auth-errors";
import { todayISO } from "@/lib/dates";
import { isEmail } from "@/lib/email";
import { parseProfileForm } from "@/lib/profile-form";
import { notifyUsers } from "@/lib/notify-users";
import { isPermission } from "@/lib/permissions";
import { setAccountActive } from "@/lib/account-active";
import { parseContract } from "@/lib/contracts";
import { parseStage } from "@/lib/stage";
import { WEEKLY_MAX } from "@/lib/weekly-limits";
import { ROLE_LABEL, isAssignableRole, isRequestableRole, type Role, type Slot } from "@/lib/types";

const NO_KEY =
  "Manca la chiave segreta di Supabase (SUPABASE_SECRET_KEY) su Vercel: senza, non posso creare o eliminare account né impostare password.";

export async function changeRole(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const role = formData.get("role");
  if (!isAssignableRole(role)) return;
  await assignRole(id, role);
  revalidatePath("/admin", "layout");
}

/** Assegna un ruolo; se la persona aspettava l'approvazione, la avvisa. */
async function assignRole(id: string, role: Role) {
  const supabase = await createClient();
  const { data: before } = await supabase.from("profiles").select("role").eq("id", id).maybeSingle();
  // La funzione nel database controlla che chi chiama sia admin
  const { error } = await supabase.rpc("set_user_role", { target: id, new_role: role });
  if (!error && before?.role === "pending")
    await notifyUsers([id], (t) => ({
      title: `✅ ${t("Registrazione approvata")}`,
      body: t("Ora puoi usare l'app. Il tuo ruolo: {role}.", { role: t(ROLE_LABEL[role]) }),
      url: "/",
      ttl: 60 * 60 * 24 * 3,
    }));
  return error;
}

export type AdminState = { error?: string; ok?: string };

/** L'admin approva o rifiuta chi si è registrato come allenatore o preparatore. Rifiutare elimina l'account. */
export async function decideStaffRequest(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const id = String(formData.get("id") ?? "");
  const role = formData.get("role");
  const accept = formData.get("decision") === "accept";
  if (!isRequestableRole(role)) return { error: t("Richiesta non valida") };

  // La pagina può essere rimasta aperta: non toccare chi nel frattempo ha già avuto una risposta
  const supabase = await createClient();
  const { data: person } = await supabase.from("profiles").select("role, first_name, last_name").eq("id", id).maybeSingle();
  if (person?.role !== "pending") {
    revalidatePath("/admin", "layout");
    return { error: t("Questa richiesta ha già avuto una risposta.") };
  }
  const name = `${person.first_name} ${person.last_name}`.trim();

  if (accept) {
    const error = await assignRole(id, role);
    if (error) return { error: t("Non riuscito: {error}", { error: error.message }) };
  } else {
    const admin = createAdminClient();
    if (!admin) return { error: t(NO_KEY) };
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return { error: t("Non riuscito: {error}", { error: error.message }) };
  }
  revalidatePath("/admin", "layout");
  return {
    ok: accept
      ? t("{name} approvato. Ruolo: {role}", { name, role: t(ROLE_LABEL[role]) })
      : t("Richiesta di {name} rifiutata", { name }),
  };
}

/** Accende o spegne le funzioni da admin di un allenatore o di un preparatore. */
export async function savePermissions(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_permissions", {
    p_user: String(formData.get("id") ?? ""),
    p_permissions: formData.getAll("permissions").filter(isPermission),
  });
  if (error) return { error: t("Non riuscito: {error}", { error: translateKnown(t, error.message) }) };
  revalidatePath("/admin", "layout");
  return { ok: t("Permessi salvati ✓ Valgono da subito.") };
}

/** Allenatori preferiti di un atleta: l'elenco inviato sostituisce quello salvato. */
export async function savePreferredCoaches(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_preferred_coaches", { p_athlete: id, p_coaches: formData.getAll("coaches").map(String) });
  if (error) return { error: t("Non riuscito: {error}", { error: translateKnown(t, error.message) }) };
  revalidatePath(`/admin/utenti/${id}`);
  return { ok: t("Preferiti salvati ✓") };
}

/** Categorie di età e classifiche adatte a un allenatore: le scelte inviate sostituiscono quelle salvate. */
export async function saveCoachGroups(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_coach_groups", {
    p_coach: id,
    p_ages: formData.getAll("ages").map(String),
    p_rankings: formData.getAll("rankings").map(String),
  });
  if (error) return { error: t("Non riuscito: {error}", { error: translateKnown(t, error.message) }) };
  revalidatePath(`/admin/utenti/${id}`);
  return { ok: t("Età e classifiche salvate ✓") };
}

/** Massimo di sessioni settimanali di un atleta: campo vuoto = nessun massimo. */
export async function saveWeeklyLimit(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const text = String(formData.get("max_sessions") ?? "").trim();
  const max = text ? Number(text) : null;
  if (max !== null && !(Number.isInteger(max) && max >= 1 && max <= WEEKLY_MAX))
    return { error: t("Scrivi un numero da 1 a {max}, o lascia vuoto.", { max: WEEKLY_MAX }) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_weekly_limit", { p_athlete: String(formData.get("id") ?? ""), p_max: max });
  if (error) return { error: t("Non riuscito: {error}", { error: translateKnown(t, error.message) }) };
  revalidatePath("/admin", "layout");
  return { ok: t(max === null ? "Massimo tolto ✓" : "Massimo salvato ✓") };
}

/** Periodo del contratto di allenamento di un atleta: sostituisce quello salvato. */
export async function saveContract(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  const period = parseContract(formData);
  if ("error" in period) return { error: t(period.error) };
  return applyContract(formData, period, t("Contratto salvato ✓"));
}

export async function removeContract(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  return applyContract(formData, { from: null, to: null }, t("Contratto tolto ✓"));
}

async function applyContract(formData: FormData, period: { from: string | null; to: string | null }, ok: string): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_contract", { p_athlete: String(formData.get("id") ?? ""), p_from: period.from, p_to: period.to });
  if (error) return { error: t("Non riuscito: {error}", { error: translateKnown(t, error.message) }) };
  revalidatePath("/admin", "layout");
  return { ok };
}

/** L'admin modifica dati anagrafici e classifica di un utente. */
export async function adminUpdateProfile(
  _: { error?: string; ok?: boolean },
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  const t = await getT();
  await requireRole("admin");
  const id = String(formData.get("id") ?? "");
  const parsed = parseProfileForm(formData, false);
  if ("error" in parsed) return { error: t(parsed.error) };
  const supabase = await createClient();
  const { error, count } = await supabase.from("profiles").update(parsed.values, { count: "exact" }).eq("id", id);
  if (error || !count) return { error: error ? t("Salvataggio non riuscito: {error}", { error: error.message }) : t("Salvataggio non riuscito, riprova") };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function adminCreateUser(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  // "stage" non è un ruolo: è un atleta con le date di arrivo e partenza
  const isStage = formData.get("role") === "stage";
  const role = isStage ? "athlete" : (formData.get("role") ?? "athlete");
  if (!isEmail(email)) return { error: t("Email non valida.") };
  if (password.length < 8) return { error: t("La password temporanea deve avere almeno 8 caratteri.") };
  if (!isAssignableRole(role)) return { error: t("Ruolo non valido.") };
  const parsed = parseProfileForm(formData, false);
  if ("error" in parsed) return { error: t(parsed.error) };
  const dates = isStage ? parseStage(formData) : null;
  if (dates && "error" in dates) return { error: t(dates.error) };

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: parsed.values.first_name, last_name: parsed.values.last_name },
  });
  if (error || !data.user) {
    if (/already/i.test(error?.message ?? "")) return { error: t("Esiste già un account con questa email.") };
    return { error: t("Creazione non riuscita: {error}", { error: error?.message ?? "" }) };
  }
  // il profilo viene creato dal database; completiamo dati e ruolo con la sessione dell'admin
  const supabase = await createClient();
  const { error: pe } = await supabase.from("profiles").update(parsed.values).eq("id", data.user.id);
  if (pe) return { error: t("Account creato, ma dati non salvati: {error}", { error: pe.message }) };
  if (role !== "athlete") {
    const { error: re } = await supabase.rpc("set_user_role", { target: data.user.id, new_role: role });
    if (re) return { error: t("Account creato, ma ruolo non impostato: {error}", { error: re.message }) };
  }
  if (dates) {
    const { error: se } = await supabase.rpc("set_stage", { p_athlete: data.user.id, p_from: dates.from, p_to: dates.to, p_slots: dates.slots });
    if (se) return { error: t("Account creato, ma date dello stage non salvate: {error}", { error: se.message }) };
  }

  revalidatePath("/admin", "layout");
  return {
    ok: t("Account creato ✓ Comunica a {name}: email {email} e password temporanea {password} (potrà cambiarla dal Profilo).", {
      name: parsed.values.first_name,
      email,
      password,
    }),
  };
}

export async function adminSetPassword(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };
  const id = String(formData.get("id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: t("La password deve avere almeno 8 caratteri.") };
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: t("Non riuscito: {error}", { error: error.message }) };
  return { ok: t("Password impostata ✓ Comunicala all'utente: {password}", { password }) };
}

/** L'admin cambia l'email di accesso di un utente: vale subito, senza conferma. */
export async function adminSetEmail(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };
  const id = String(formData.get("id") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isEmail(email)) return { error: t("Email non valida.") };
  // Qui Supabase, con un'email già usata, risponde solo con un errore generico: controlliamo prima
  const { data: taken } = await admin.from("profiles").select("id").eq("email", email).neq("id", id).limit(1);
  if (taken?.length) return { error: t("Esiste già un account con questa email.") };
  // il database aggiorna anche l'email del profilo (migration 18)
  const { error } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
  if (error) return { error: authError(error, t) };
  revalidatePath("/", "layout");
  return { ok: t("Email cambiata ✓ Avvisa l'utente: da ora accede con {email} e la stessa password. Se non ne ha ancora una, la sceglie da Password dimenticata.", { email }) };
}

export async function adminDeleteUser(formData: FormData) {
  const me = await requireRole("admin");
  const admin = createAdminClient();
  const id = String(formData.get("id") ?? "");
  if (!admin || !id || id === me.id) return;
  await admin.auth.admin.deleteUser(id); // il profilo e le sue presenze vengono eliminati a cascata
  revalidatePath("/admin", "layout");
  redirect("/admin/utenti");
}

/** Attiva o disattiva un utente senza eliminarlo: da disattivato non può accedere. */
export async function setUserActive(formData: FormData) {
  const me = await requireRole("admin");
  const admin = createAdminClient();
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  if (!admin || !id || id === me.id) return;
  // riattivato a mano: uno stage finito non deve richiudersi da solo
  if (active) await admin.from("profiles").update({ stage_closes_on: null }).eq("id", id).lt("stage_closes_on", todayISO());
  await setAccountActive(admin, id, active);
  revalidatePath("/admin", "layout");
}

/** Mette un atleta in stage o ne cambia date e fasce. Se l'account era chiuso, lo riapre. */
export async function saveStage(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  const dates = parseStage(formData);
  if ("error" in dates) return { error: t(dates.error) };
  return applyStage(String(formData.get("id") ?? ""), dates, t("Stage salvato ✓"));
}

/** Da stage ad atleta: spariscono le date e l'accesso non scade più. */
export async function convertStage(_: AdminState, formData: FormData): Promise<AdminState> {
  const t = await getT();
  await requireRole("admin");
  return applyStage(
    String(formData.get("id") ?? ""),
    { from: null, to: null, slots: null },
    t("Ora è un atleta ✓ Avvisalo: da adesso le presenze le segna da solo."),
  );
}

async function applyStage(id: string, dates: { from: string | null; to: string | null; slots: Slot[] | null }, ok: string): Promise<AdminState> {
  const t = await getT();
  const admin = createAdminClient();
  if (!admin) return { error: t(NO_KEY) };
  const supabase = await createClient();
  const { data: person } = await supabase.from("profiles").select("active").eq("id", id).maybeSingle();
  // La funzione nel database controlla che chi chiama sia admin
  const { error } = await supabase.rpc("set_stage", { p_athlete: id, p_from: dates.from, p_to: dates.to, p_slots: dates.slots });
  if (error) return { error: t("Non riuscito: {error}", { error: error.message }) };
  const reopened = person?.active !== false || (await setAccountActive(admin, id, true));
  revalidatePath("/admin", "layout");
  revalidatePath("/presenze");
  return reopened ? { ok } : { error: t("Date salvate, ma l'account è ancora disattivato: riattivalo da qui sopra.") };
}
