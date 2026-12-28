import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { noticeDue } from "./contracts";
import { formatDay, todayISO } from "./dates";
import { notifyEach } from "./notify-users";

type Row = { athlete_id: string; ends_on: string; notified_days: number | null };

/** Le notifiche partono solo di giorno, dalle 9 alle 20 (ora italiana). */
function daytime(now = new Date()) {
  const hour = Number(now.toLocaleTimeString("sv-SE", { timeZone: "Europe/Rome", hour: "2-digit" }));
  return hour >= 9 && hour < 20;
}

/**
 * Avvisa gli atleti attivi il cui contratto sta per scadere, una volta per ogni preavviso.
 * Chi non è stato raggiunto resta da avvisare: riceverà la notifica quando la attiva.
 * `db` è il client con la chiave segreta. Restituisce quanti atleti ha avvisato.
 */
export async function notifyExpiringContracts(db: SupabaseClient): Promise<number> {
  if (!daytime()) return 0;
  const today = todayISO();
  const { data, error } = await db
    .from("contracts")
    .select("athlete_id, ends_on, notified_days, profiles!inner(role, active)")
    .eq("profiles.role", "athlete")
    .eq("profiles.active", true)
    .lte("starts_on", today)
    .gte("ends_on", today)
    .returns<Row[]>();
  if (error) console.error("Contratti in scadenza non letti", error);

  const due = (data ?? []).flatMap((c) => {
    const days = noticeDue(c.ends_on, today);
    return days !== null && (c.notified_days === null || c.notified_days > days) ? [{ ...c, days }] : [];
  });
  if (!due.length) return 0;

  const { data: devices } = await db.from("push_subscriptions").select("user_id").in("user_id", due.map((c) => c.athlete_id));
  const reachable = new Set((devices ?? []).map((d) => d.user_id as string));

  // Segna prima di inviare, così due chiamate ravvicinate non avvisano due volte
  const claimed: typeof due = [];
  for (const c of due.filter((c) => reachable.has(c.athlete_id))) {
    const claim = db.from("contracts").update({ notified_days: c.days }).eq("athlete_id", c.athlete_id).eq("ends_on", c.ends_on);
    const { data: updated, error } = await (
      c.notified_days === null ? claim.is("notified_days", null) : claim.eq("notified_days", c.notified_days)
    ).select("athlete_id");
    if (error) console.error("Preavviso del contratto non registrato", error);
    if (updated?.length) claimed.push(c);
  }

  const endOf = new Map(claimed.map((c) => [c.athlete_id, c.ends_on]));
  const reached = await notifyEach([...endOf.keys()], (id) => (t, lang) => ({
    title: `📄 ${t("Contratto in scadenza")}`,
    body: t("Il tuo contratto di allenamento scade {day}. Contatta lo staff per rinnovarlo.", {
      day: formatDay(endOf.get(id)!, lang, { year: "numeric" }),
    }),
    url: "/profilo",
    ttl: 60 * 60 * 24 * 3,
  }));

  for (const c of claimed.filter((c) => !reached.has(c.athlete_id)))
    await db.from("contracts").update({ notified_days: c.notified_days }).eq("athlete_id", c.athlete_id).eq("ends_on", c.ends_on);
  return reached.size;
}
