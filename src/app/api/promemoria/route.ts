import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { LOCALE } from "@/lib/i18n";
import { languagesOf } from "@/lib/i18n/server";
import { configured, sendLocalized, vapidInfo, withBadges, type Target } from "@/lib/push";
import { notifyExpiringContracts } from "@/lib/contract-notices";
import { closeExpiredStages } from "@/lib/account-active";
import { inStage, loadStages } from "@/lib/stage";
import { inactiveIds } from "@/lib/inactive";
import type { Slot } from "@/lib/types";
import { addDays, formatDay, todayISO } from "@/lib/dates";

/**
 * Chiamato ogni 5 minuti dal database (pg_cron). Se manca il tempo impostato alla
 * scadenza delle presenze di un giorno di allenamento, avvisa gli atleti.
 * Prima, anche con il promemoria disattivato, chiude gli account stage scaduti e avvisa
 * chi ha il contratto in scadenza.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "non autorizzato" }, { status: 401 });

  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "SUPABASE_SECRET_KEY mancante" }, { status: 500 });
  const stage_chiusi = await closeExpiredStages(db);
  if (!configured()) return NextResponse.json({ skipped: "notifiche non configurate", stage_chiusi });
  const contratti_avvisati = await notifyExpiringContracts(db);

  const { data: settings } = await db
    .from("settings")
    .select("reminder_minutes, reminder_only_missing")
    .eq("id", 1)
    .single();
  const minutes = settings?.reminder_minutes as number | null | undefined;
  if (!minutes) return NextResponse.json({ skipped: "promemoria disattivato", stage_chiusi, contratti_avvisati });

  const today = todayISO();
  const { data: days, error: daysErr } = await db.rpc("deadlines", { d_from: today, d_to: addDays(today, 7) });
  if (daysErr) return NextResponse.json({ error: `scadenze: ${daysErr.message}` }, { status: 500 });
  const now = Date.now();
  const due = ((days ?? []) as { day: string; deadline_at: string; slots: string[] | null }[]).filter((d) => {
    const deadline = new Date(d.deadline_at).getTime();
    return (d.slots ?? []).length > 0 && now >= deadline - minutes * 60_000 && now < deadline;
  });

  const results: { day: string; sent: number; atleti?: number; dispositivi?: number; errori?: string[] }[] = [];
  for (const d of due) {
    // già inviato (ad almeno un dispositivo) per questo giorno?
    const { data: log } = await db.from("reminder_log").select("sent").eq("day", d.day).maybeSingle();
    if (log && (log.sent as number) > 0) {
      results.push({ day: d.day, sent: -1 });
      continue;
    }
    if (!log) {
      // registra subito, così due chiamate ravvicinate non inviano due volte
      const { error: lockErr } = await db.from("reminder_log").insert({ day: d.day });
      if (lockErr) continue;
    }

    const { data: athletes } = await db.from("profiles").select("id").eq("role", "athlete");
    const [off, stages] = await Promise.all([inactiveIds(db), loadStages(db)]);
    // chi è in stage si avvisa solo per i giorni e le fasce dello stage
    const expected = (id: string) => {
      const stage = stages.get(id);
      return !off.has(id) && (!stage || (d.slots ?? []).some((s) => inStage(stage, d.day, s as Slot)));
    };
    let ids = (athletes ?? []).map((a) => a.id as string).filter(expected);
    if (settings?.reminder_only_missing) {
      const { data: done } = await db.from("availability").select("athlete_id").eq("day", d.day);
      const answered = new Set((done ?? []).map((r) => r.athlete_id as string));
      ids = ids.filter((id) => !answered.has(id));
    }
    let sent = 0;
    let errors: string[] = [];
    let devices = 0;
    if (ids.length) {
      const [{ data }, languages] = await Promise.all([
        db.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").in("user_id", ids),
        languagesOf(db, ids),
      ]);
      const subs = ((data ?? []) as (Target & { user_id: string })[]).map((s) => ({ ...s, language: languages.get(s.user_id) }));
      devices = subs.length;
      ({ sent, errors } = await sendLocalized(db, await withBadges(subs), (t, lang) => ({
        title: `⏰ ${t("Presenze in scadenza")}`,
        body: t("Hai tempo fino alle {time} per segnare la presenza di {day}.", {
          time: new Date(d.deadline_at).toLocaleTimeString(LOCALE[lang], {
            timeZone: "Europe/Rome",
            hour: "2-digit",
            minute: "2-digit",
          }),
          day: formatDay(d.day, lang),
        }),
        url: "/presenze",
      })));
    }
    await db.from("reminder_log").update({ sent, sent_at: new Date().toISOString() }).eq("day", d.day);
    results.push({ day: d.day, sent, atleti: ids.length, dispositivi: devices, errori: errors });
  }
  const next = ((days ?? []) as { day: string; deadline_at: string; slots: string[] | null }[])
    .filter((d) => (d.slots ?? []).length > 0 && new Date(d.deadline_at).getTime() > now)
    .map((d) => ({ day: d.day, scadenza: d.deadline_at, promemoria_da: new Date(new Date(d.deadline_at).getTime() - minutes * 60_000).toISOString() }))[0];
  return NextResponse.json({ ok: true, stage_chiusi, contratti_avvisati, vapid: vapidInfo(), minuti_prima: minutes, prossimo: next ?? null, results });
}
