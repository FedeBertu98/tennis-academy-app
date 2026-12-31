import { inactiveIds } from "@/lib/inactive";
import { GuestTag } from "@/components/guest-tag";
import { StageTag } from "@/components/stage-tag";
import { loadStages } from "@/lib/stage";
import { loadWeeklyLoads } from "@/lib/weekly-limits";
import { Suspense } from "react";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { Loading } from "@/components/lang";
import { translator, type Translate } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatDay, formatDeadline, isISODate, toRomeLocal, todayISO } from "@/lib/dates";
import {
  RANKING_GROUPS,
  inRankingGroup,
  rankingLabel,
  type RankingGroup,
} from "@/lib/ranking";
import {
  SLOTS,
  timePrefText,
  type GuestRow,
  type Preferences,
  type Profile,
  type Slot,
} from "@/lib/types";
import { SurfacesProvider } from "@/components/surfaces";
import { surfaceName, type SurfaceInfo } from "@/lib/surfaces";
import { loadSurfaceChoices } from "@/lib/surfaces-server";
import { PushToggle } from "@/components/push-toggle";
import { CopyButton } from "@/components/copy-button";
import { isPastDay, nextTrainingDay } from "@/lib/training-days";
import { Countdown } from "@/components/countdown";
import { GuestForm } from "./guest-form";
import { adminRemoveAvailability, removeGuest, setDayDeadline, setDaySlots } from "./actions";
import type { LateRequest } from "@/lib/late-requests";
import type { Absence, ChangeRequest } from "@/lib/late-changes";
import { Absences } from "./absences";
import { ChangeRequests } from "./change-requests";
import { LateRequests } from "./late-requests";
import { AdminAvailabilityForm, EditAvailability } from "./availability-form";

type Athlete = Pick<Profile, "id" | "first_name" | "last_name" | "ranking_fitp" | "ranking_int" | "utr" | "sex">;
type Row = Preferences & { slot: Slot; profiles: Athlete };

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const me = await getCurrentProfile();
  const canManage = can(me, "schedule");
  // un allenatore senza permesso può solo consultare
  if (!canManage && me.role !== "coach") redirect("/");
  const lang = await getLang();
  const t = translator(lang);
  const sp = await searchParams;
  const supabase = await createClient();
  const day = isISODate(sp.giorno) ? sp.giorno : await nextTrainingDay(supabase);
  const past = isPastDay(day);
  // nei giorni passati si può solo consultare
  const editable = canManage && !past;
  const level = RANKING_GROUPS.some((g) => g.id === sp.livello) ? (sp.livello as RankingGroup) : null;
  const sex = sp.sesso === "M" || sp.sesso === "F" ? sp.sesso : null;

  const [{ data, error }, { data: dl }, { data: athletes }, { data: late }, { data: absent }, { data: changes }, choices, { data: guestRows }] = await Promise.all([
    supabase
      .from("availability")
      .select(
        "slot, surface, time_pref, time_from, time_to, note, profiles!inner(id, first_name, last_name, ranking_fitp, ranking_int, utr, sex)",
      )
      .eq("day", day)
      .returns<Row[]>(),
    supabase.rpc("deadlines", { d_from: day, d_to: day }),
    editable
      ? supabase
          .from("profiles")
          .select("id, first_name, last_name, ranking_fitp, ranking_int, utr, sex")
          .eq("role", "athlete")
          .order("last_name")
          .returns<Athlete[]>()
      : Promise.resolve({ data: [] as Athlete[] }),
    // tutte quelle del giorno aperto + quelle in attesa da oggi in poi
    supabase
      .from("late_requests")
      .select("id, athlete_id, day, slot, message, status, profiles(id, first_name, last_name, ranking_fitp, ranking_int, utr, sex)")
      .or(`day.eq.${day},and(status.eq.pending,day.gte.${todayISO()})`)
      .order("day")
      .order("created_at")
      .returns<(LateRequest & { profiles: Athlete })[]>(),
    // assenze e modifiche dopo la scadenza: lette a parte perché arrivano con la migration 12
    supabase
      .from("absences")
      .select("athlete_id, day, slot, reason, profiles(id, first_name, last_name)")
      .or(`day.eq.${day},day.gte.${todayISO()}`)
      .order("day")
      .order("created_at")
      .returns<(Absence & { profiles: Athlete })[]>(),
    supabase
      .from("change_requests")
      .select("id, athlete_id, day, slot, new_slot, surface, time_pref, time_from, time_to, note, reason, status, profiles(id, first_name, last_name)")
      .or(`day.eq.${day},and(status.eq.pending,day.gte.${todayISO()})`)
      .order("day")
      .order("created_at")
      .returns<(ChangeRequest & { profiles: Athlete })[]>(),
    loadSurfaceChoices(supabase),
    supabase.from("guests").select("id, slot, name, level, surface, time_pref, time_from, time_to, note").eq("day", day).order("name").returns<GuestRow[]>(),
  ]);
  // com'è adesso la presenza di chi chiede un cambio, per confrontare prima e dopo
  const waitingChanges = (changes ?? []).filter((c) => c.status === "pending" && c.day >= todayISO());
  const { data: current } = waitingChanges.length
    ? await supabase
        .from("availability")
        .select("athlete_id, day, slot, surface, time_pref, time_from, time_to, note")
        .in("athlete_id", waitingChanges.map((c) => c.athlete_id))
        .gte("day", todayISO())
        .returns<(Preferences & { athlete_id: string; day: string; slot: Slot })[]>()
    : { data: [] };
  const withName = <R extends { profiles: Athlete }>({ profiles: p, ...r }: R) => ({ ...r, name: `${p.last_name} ${p.first_name}` });
  const changeItems = waitingChanges.map((c) => ({
    ...withName(c),
    current: (current ?? []).find((a) => a.athlete_id === c.athlete_id && a.day === c.day && a.slot === c.slot) ?? null,
  }));
  const changedKeys = new Set((changes ?? []).filter((r) => r.day === day && r.status === "accepted").map((r) => `${r.athlete_id}|${r.new_slot}`));
  const lateKeys = new Set(
    (late ?? []).filter((r) => r.day === day && r.status === "accepted").map((r) => `${r.athlete_id}|${r.slot}`),
  );
  const lateItems = (late ?? [])
    .filter((r) => r.day >= todayISO() && r.status !== "accepted")
    .map(({ profiles: p, ...r }) => ({
      ...r,
      name: `${p.last_name} ${p.first_name}`,
      ranking: `${p.sex ? `${p.sex} · ` : ""}${rankingLabel(p)}`,
    }));

  const [off, stages, weekly] = await Promise.all([inactiveIds(supabase), loadStages(supabase), loadWeeklyLoads(supabase, day)]);
  const deadline = (dl as { deadline_at: string; is_custom: boolean; slots: Slot[] | null }[] | null)?.[0];
  const { data: td } = await supabase.from("training_days").select("slots").eq("day", day).maybeSingle();
  const customSlots = td?.slots != null;
  const daySlots = deadline?.slots ?? [];
  const allRows = data ?? [];
  const rows = allRows.filter(
    (r) => (!level || inRankingGroup(r.profiles, level)) && (!sex || r.profiles.sex === sex),
  );
  const bySlot = Object.fromEntries(
    SLOTS.map((s) => [
      s,
      rows
        .filter((r) => r.slot === s)
        .sort(
          (a, b) =>
            a.profiles.last_name.localeCompare(b.profiles.last_name, "it") ||
            a.profiles.first_name.localeCompare(b.profiles.first_name, "it"),
        ),
    ]),
  ) as Record<Slot, Row[]>;

  const morningIds = new Set(bySlot.mattina.map((r) => r.profiles.id));
  const both = new Set(bySlot.pomeriggio.filter((r) => morningIds.has(r.profiles.id)).map((r) => r.profiles.id));
  // gli ospiti si vedono con qualsiasi filtro: il loro livello è un testo libero
  const guests = guestRows ?? [];
  const uniqueCount = new Set([...rows.map((r) => r.profiles.id), ...guests.map((g) => g.name.toLowerCase())]).size;

  const href = (params: { giorno?: string; livello?: string | null; sesso?: string | null }) => {
    const q = new URLSearchParams();
    q.set("giorno", params.giorno ?? day);
    const l = params.livello === undefined ? level : params.livello;
    if (l) q.set("livello", l);
    const x = params.sesso === undefined ? sex : params.sesso;
    if (x) q.set("sesso", x);
    return `/admin?${q}`;
  };

  return (
    <SurfacesProvider value={choices}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link href={href({ giorno: addDays(day, -1) })} className="btn-secondary" aria-label={t("Giorno precedente")}>←</Link>
          <div className="text-center">
            <h1 className="text-xl font-semibold capitalize">{formatDay(day, lang)}</h1>
            <p className="text-sm text-stone-600">
              {t(past ? "{n} atleti presenti" : "{n} atleti disponibili", { n: uniqueCount })}
              {day === todayISO() ? ` · ${t("oggi")}` : day === addDays(todayISO(), 1) ? ` · ${t("domani")}` : ""}
            </p>
            {past && (
              <span className="mt-1 inline-block rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-700">
                {t("Giornata passata · sola lettura")}
              </span>
            )}
          </div>
          <Link href={href({ giorno: addDays(day, 1) })} className="btn-secondary" aria-label={t("Giorno successivo")}>→</Link>
        </div>

        <form className="flex items-center justify-center gap-2 text-sm" action="/admin">
          <input type="date" name="giorno" defaultValue={day} className="input w-auto py-1" />
          {level && <input type="hidden" name="livello" value={level} />}
          <button className="btn-secondary py-1">{t("Vai")}</button>
        </form>

        {canManage && (
          <PushToggle hideWhenOn prompt="Ricevi una notifica quando arriva una richiesta in ritardo" />
        )}
        {canManage && <LateRequests items={lateItems} day={day} />}
        {canManage && <ChangeRequests items={changeItems} day={day} />}
        <Absences items={(absent ?? []).map(withName)} day={day} t={t} lang={lang} />

        <div className="card flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            {t("Allenamenti:")}{" "}
            <strong>
              {daySlots.length === 0
                ? t("nessuno (giorno libero)")
                : daySlots.length === 2
                  ? t("mattina e pomeriggio")
                  : t("solo {slot}", { slot: t(daySlots[0]) })}
            </strong>{" "}
            <span className="text-xs text-stone-500">{t(customSlots ? "(eccezione per questo giorno)" : "(regola settimanale)")}</span>
          </div>
          {editable && (
            <form action={setDaySlots} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="day" value={day} />
              <label className="flex items-center gap-1">
                <input type="checkbox" name="mattina" defaultChecked={daySlots.includes("mattina")} /> {t("Mattina")}
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" name="pomeriggio" defaultChecked={daySlots.includes("pomeriggio")} /> {t("Pomeriggio")}
              </label>
              <button className="btn-secondary py-1">{t("Salva per questo giorno")}</button>
              {customSlots && (
                <button name="reset" value="1" className="text-xs text-stone-600 underline">{t("Ripristina regola")}</button>
              )}
            </form>
          )}
        </div>

        {deadline && daySlots.length > 0 && (
          <div className="card flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <div>
                {t("Scadenza presenze:")} <strong>{formatDeadline(deadline.deadline_at, lang)}</strong>{" "}
                {deadline.is_custom && <span className="text-xs text-amber-800">{t("(personalizzata)")}</span>}
              </div>
              <Countdown deadline={deadline.deadline_at} />
            </div>
            {editable && (
              <form action={setDayDeadline} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="day" value={day} />
                <input
                  type="datetime-local"
                  name="deadline"
                  className="input w-auto py-1"
                  defaultValue={toRomeLocal(deadline.deadline_at)}
                />
                <button className="btn-secondary py-1">{t("Cambia")}</button>
                {deadline.is_custom && (
                  <button name="reset" value="1" className="text-xs text-stone-600 underline">
                    {t("Ripristina regola generale")}
                  </button>
                )}
              </form>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2 text-sm">
          <FilterChip href={href({ livello: null })} active={!level} label={t("Tutti")} />
          {RANKING_GROUPS.map((g) => (
            <FilterChip key={g.id} href={href({ livello: g.id })} active={level === g.id} label={t(g.label)} />
          ))}
        </div>
        <div className="flex justify-center gap-2 text-sm">
          <FilterChip href={href({ sesso: null })} active={!sex} label="M + F" />
          <FilterChip href={href({ sesso: "M" })} active={sex === "M"} label={t("Maschile")} />
          <FilterChip href={href({ sesso: "F" })} active={sex === "F"} label={t("Femminile")} />
        </div>

        {error && <p className="text-sm text-red-700">{t("Errore nel caricamento: {error}", { error: error.message })}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          {SLOTS.map((slot) => {
            const list = bySlot[slot];
            const slotGuests = guests.filter((g) => g.slot === slot);
            const inSlot = new Set(allRows.filter((r) => r.slot === slot).map((r) => r.profiles.id));
            const addable = (athletes ?? []).filter((a) => !inSlot.has(a.id) && !off.has(a.id));
            return (
              <section key={slot} className="card">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold capitalize">
                    {t(slot)} <span className="text-stone-500">({list.length + slotGuests.length})</span>
                  </h2>
                  {list.length + slotGuests.length > 0 && (
                    <CopyButton
                      text={[...slotGuests.map((g) => g.name), ...list.map((r) => `${r.profiles.last_name} ${r.profiles.first_name}`)].join("\n")}
                    />
                  )}
                </div>
                {list.length + slotGuests.length === 0 ? (
                  <p className="text-sm text-stone-500">{t("Nessun atleta.")}</p>
                ) : (
                  <ol className="divide-y divide-stone-100">
                    {slotGuests.map((g) => (
                      <li key={`ospite${g.id}`} className="py-2 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            {g.name}
                            <GuestTag />
                          </span>
                          <span className="flex max-w-[55%] shrink-0 items-center gap-2">
                            {g.level && <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-700">{g.level}</span>}
                            {editable && (
                              <form action={removeGuest}>
                                <input type="hidden" name="day" value={day} />
                                <input type="hidden" name="guest_id" value={g.id} />
                                <button className="text-stone-400 hover:text-red-700" aria-label={t("Togli ospite")} title={t("Togli ospite")}>
                                  ×
                                </button>
                              </form>
                            )}
                          </span>
                        </div>
                        <PreferenceTags prefs={g} surfaces={choices.surfaces} t={t} />
                      </li>
                    ))}
                    {list.map((r) => {
                      const p = r.profiles;
                      const load = weekly.get(p.id);
                      return (
                        <li key={p.id} className="py-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              {p.last_name} {p.first_name}
                              {stages.has(p.id) && <StageTag />}
                              {both.has(p.id) && (
                                <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                                  {t("mattina + pomeriggio")}
                                </span>
                              )}
                              {changedKeys.has(`${p.id}|${slot}`) && (
                                <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-800">
                                  {t("modificata")}
                                </span>
                              )}
                              {lateKeys.has(`${p.id}|${slot}`) && (
                                <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-800">
                                  {t("in ritardo")}
                                </span>
                              )}
                            </span>
                            <span className="flex max-w-[55%] shrink-0 items-center gap-2">
                              <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-700">
                                {p.sex ? `${p.sex} · ` : ""}
                                {rankingLabel(p)}
                              </span>
                              {editable && (
                                <form action={adminRemoveAvailability}>
                                  <input type="hidden" name="day" value={day} />
                                  <input type="hidden" name="slot" value={slot} />
                                  <input type="hidden" name="athlete_id" value={p.id} />
                                  <button className="text-stone-400 hover:text-red-700" aria-label={t("Rimuovi")} title={t("Rimuovi")}>
                                    ×
                                  </button>
                                </form>
                              )}
                            </span>
                          </div>
                          {load && load.booked > load.max && (
                            <p className="mt-1 text-xs text-amber-800">
                              ⚠ {t("{n} prenotate in settimana, massimo {max}", { n: load.booked, max: load.max })}
                            </p>
                          )}
                          <PreferenceTags prefs={r} surfaces={choices.surfaces} t={t} />
                          {editable && (
                            <EditAvailability
                              day={day}
                              slot={slot}
                              athleteId={p.id}
                              initial={{ surface: r.surface, time_pref: r.time_pref, time_from: r.time_from, time_to: r.time_to, note: r.note }}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}

                {editable && addable.length > 0 && (
                  <div className="mt-3 border-t border-stone-100 pt-3">
                    <AdminAvailabilityForm
                      day={day}
                      slot={slot}
                      athletes={addable.map((a) => ({
                        id: a.id,
                        label: `${a.last_name} ${a.first_name} (${a.sex ? `${a.sex} · ` : ""}${rankingLabel(a)})`,
                      }))}
                    />
                  </div>
                )}
                {editable && <GuestForm day={day} slot={slot} />}
              </section>
            );
          })}
        </div>
      </div>
    </SurfacesProvider>
  );
}

/** Superficie, orari e nota sotto il nome; niente se non ce ne sono. */
function PreferenceTags({ prefs: p, surfaces, t }: { prefs: Preferences; surfaces: SurfaceInfo[]; t: Translate }) {
  const time = timePrefText(p, t);
  if (p.surface === "indifferente" && !time && !p.note) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1 text-xs">
      {p.surface !== "indifferente" && (
        <span className="rounded bg-orange-50 px-1.5 py-0.5 text-orange-900">{surfaceName(surfaces, p.surface, t)}</span>
      )}
      {time && <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-900">⏰ {time}</span>}
      {p.note && <span className="text-stone-500">“{p.note}”</span>}
    </div>
  );
}

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 ${active ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 bg-white"}`}
    >
      {label}
    </Link>
  );
}
