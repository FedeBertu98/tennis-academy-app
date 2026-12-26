-- =====================================================================
-- Account "stage": un atleta che resta solo per un periodo, dal giorno di
-- arrivo a quello di partenza, mattina e pomeriggio o solo una delle due fasce.
-- Le presenze di quei giorni sono già segnate,
-- l'accesso si chiude da solo una settimana dopo la partenza (lo fa l'app,
-- con la chiamata del promemoria) e l'account si può convertire in atleta.
-- Da eseguire PRIMA di mettere online la nuova versione dell'app: quella
-- vecchia continua a funzionare. Si può eseguire anche più di una volta.
-- Richiede le migration fino alla 23. Se si riesegue la 11, rieseguire poi questa.
-- =====================================================================
begin;

-- Il ruolo resta "atleta": è uno stage chi ha le due date.
alter table public.profiles
  add column if not exists stage_from      date,
  add column if not exists stage_to        date,
  -- fasce in cui si allena durante lo stage
  add column if not exists stage_slots     text[] not null default '{mattina,pomeriggio}'
    check (stage_slots <@ '{mattina,pomeriggio}' and cardinality(stage_slots) > 0),
  -- ultimo giorno di accesso; vuoto se l'admin ha riattivato l'account a mano
  add column if not exists stage_closes_on date,
  -- per chi è stato convertito: da quando contano i giorni di allenamento nelle statistiche
  add column if not exists athlete_since   date;
alter table public.profiles drop constraint if exists profiles_stage_check;
alter table public.profiles add constraint profiles_stage_check check (
  (stage_from is null and stage_to is null and stage_closes_on is null)
  or (stage_from is not null and stage_to is not null and stage_from <= stage_to));

grant select (stage_from, stage_to, stage_slots, stage_closes_on, athlete_since) on public.profiles to authenticated;
grant update (stage_closes_on) on public.profiles to service_role;

-- ---------------------------------------------------------------------
-- Date e fasce dello stage (solo admin). Segna le presenze nuove e toglie quelle non più
-- comprese: ciò che l'atleta ha già cambiato nelle altre resta.
-- Senza date l'account diventa un atleta come gli altri; le presenze già segnate restano.
-- ---------------------------------------------------------------------
drop function if exists public.set_stage(uuid, date, date);
create or replace function public.set_stage(p_athlete uuid, p_from date, p_to date, p_slots text[])
returns void
language plpgsql security definer set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Rome')::date;
  p public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può modificare gli stage';
  end if;
  select * into p from public.profiles x where x.id = p_athlete for update;
  if not found or p.role <> 'athlete' then
    raise exception 'Solo un atleta può avere le date di uno stage';
  end if;

  if p_from is null and p_to is null then
    update public.profiles set
      stage_from = null, stage_to = null, stage_closes_on = null, stage_slots = default,
      athlete_since = case when p.stage_from <= today then p.stage_from else p.athlete_since end
      where id = p_athlete;
    return;
  end if;

  if p_from is null or p_to is null or p_from > p_to or p_to < today or p_to - p_from > 180 then
    raise exception 'Date dello stage non valide';
  end if;
  if p_slots is null or cardinality(p_slots) = 0 or not p_slots <@ '{mattina,pomeriggio}' then
    raise exception 'Fasce dello stage non valide';
  end if;
  update public.profiles set stage_from = p_from, stage_to = p_to, stage_slots = p_slots, stage_closes_on = p_to + 7
    where id = p_athlete;

  delete from public.availability a
    where a.athlete_id = p_athlete and a.day >= today
      and a.day between p.stage_from and p.stage_to and a.slot = any (p.stage_slots)
      and not (a.day between p_from and p_to and a.slot = any (p_slots));
  insert into public.availability (athlete_id, day, slot)
  select p_athlete, g::date, s.slot
  from generate_series(greatest(p_from, today), p_to, interval '1 day') g,
       unnest(public.day_slots(g::date)) as s(slot)
  where s.slot = any (p_slots)
    and (p.stage_from is null or g::date not between p.stage_from and p.stage_to or not s.slot = any (p.stage_slots))
  on conflict on constraint availability_athlete_id_day_slot_key do nothing;
end;
$$;

-- ---------------------------------------------------------------------
-- Se cambiano i giorni di allenamento, le presenze degli stage li seguono
-- ---------------------------------------------------------------------
create or replace function public.sync_stage_day(p_day date, p_before text[], p_after text[])
returns void
language sql security definer set search_path = public
as $$
  delete from public.availability a
    using public.profiles p
    where p.id = a.athlete_id and p.role = 'athlete' and p_day between p.stage_from and p.stage_to
      and a.day = p_day and a.slot = any (p_before) and not a.slot = any (p_after);
  insert into public.availability (athlete_id, day, slot)
  select p.id, p_day, s.slot
  from public.profiles p, unnest(p_after) as s(slot)
  where p.role = 'athlete' and p.active and p_day between p.stage_from and p.stage_to
    and s.slot = any (p.stage_slots) and not s.slot = any (p_before)
  on conflict on constraint availability_athlete_id_day_slot_key do nothing;
$$;

-- Fasce della regola settimanale in un giorno
create or replace function public.weekly_day_slots(p_weekly jsonb, d date)
returns text[]
language sql immutable set search_path = public
as $$
  select array(select jsonb_array_elements_text(p_weekly -> extract(isodow from d)::int::text))
$$;

create or replace function public.stage_follow_day()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  weekly text[];
begin
  if new.day >= (now() at time zone 'Europe/Rome')::date then
    select public.weekly_day_slots(s.weekly_slots, new.day) into weekly from public.settings s where s.id = 1;
    perform public.sync_stage_day(
      new.day,
      coalesce(case when tg_op = 'UPDATE' then old.slots end, weekly),
      coalesce(new.slots, weekly));
  end if;
  return null;
end;
$$;
drop trigger if exists training_days_stage_insert on public.training_days;
create trigger training_days_stage_insert after insert on public.training_days
  for each row when (new.slots is not null) execute function public.stage_follow_day();
drop trigger if exists training_days_stage_update on public.training_days;
create trigger training_days_stage_update after update of slots on public.training_days
  for each row when (old.slots is distinct from new.slots) execute function public.stage_follow_day();

create or replace function public.stage_follow_week()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform public.sync_stage_day(
    g::date, public.weekly_day_slots(old.weekly_slots, g::date), public.weekly_day_slots(new.weekly_slots, g::date))
  from generate_series(
    (now() at time zone 'Europe/Rome')::date,
    (select max(p.stage_to) from public.profiles p),
    interval '1 day') g
  -- i giorni con un'eccezione non seguono la regola settimanale
  where not exists (select 1 from public.training_days t where t.day = g::date and t.slots is not null);
  return null;
end;
$$;
drop trigger if exists settings_stage_week on public.settings;
create trigger settings_stage_week after update of weekly_slots on public.settings
  for each row when (old.weekly_slots is distinct from new.weekly_slots) execute function public.stage_follow_week();

-- ---------------------------------------------------------------------
-- Sicurezza: chi è in stage può segnarsi solo nei giorni e nelle fasce dello stage
-- ---------------------------------------------------------------------
create or replace function public.in_my_stage(d date, p_slot text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select d between p.stage_from and p.stage_to and p_slot = any (p.stage_slots) from public.profiles p
                   where p.id = auth.uid() and p.stage_from is not null), true)
$$;

drop policy if exists "stage: solo nei suoi giorni" on public.availability;
create policy "stage: solo nei suoi giorni" on public.availability
  as restrictive for insert to authenticated with check (athlete_id <> auth.uid() or public.in_my_stage(day, slot));
drop policy if exists "stage: solo nei suoi giorni" on public.late_requests;
create policy "stage: solo nei suoi giorni" on public.late_requests
  as restrictive for insert to authenticated with check (public.in_my_stage(day, slot));
drop function if exists public.in_my_stage(date);

revoke execute on function
  public.set_stage(uuid, date, date, text[]), public.sync_stage_day(date, text[], text[]),
  public.weekly_day_slots(jsonb, date), public.stage_follow_day(), public.stage_follow_week(),
  public.in_my_stage(date, text) from public, anon, authenticated;
grant execute on function public.set_stage(uuid, date, date, text[]), public.in_my_stage(date, text) to authenticated;

-- ---------------------------------------------------------------------
-- Statistiche: come nella migration 11, ma per chi è in stage contano solo i giorni
-- dello stage e per chi è stato convertito quelli dall'inizio dell'ultimo stage
-- (oltre, in entrambi i casi, ai giorni in cui c'era).
-- ---------------------------------------------------------------------
-- Totali per giorno e per atleta. Un solo valore jsonb: non risente del limite di righe dell'API.
create or replace function public.attendance_stats(d_from date, d_to date)
returns jsonb
language plpgsql stable security invoker set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può vedere le statistiche';
  end if;
  return (
    with avail as (
      select a.day, a.athlete_id,
             bool_or(a.slot = 'mattina') as morning, bool_or(a.slot = 'pomeriggio') as afternoon
      from public.availability a
      where a.day between d_from and least(d_to, (now() at time zone 'Europe/Rome')::date)
      group by a.day, a.athlete_id
    ), sched as (
      select p.day, p.athlete_id, count(*) as sessions,
             sum(extract(epoch from p.end_time - p.start_time) / 60)::int as minutes
      from public.published_trainings(d_from, d_to) p
      group by p.day, p.athlete_id
    ), avail_day as (
      select day, count(*) as athletes, count(*) filter (where morning) as morning,
             count(*) filter (where afternoon) as afternoon
      from avail group by day
    ), sched_day as (
      select day, count(*) as scheduled from sched group by day
    ), days as (
      select day, coalesce(a.athletes, 0) as athletes, coalesce(a.morning, 0) as morning,
             coalesce(a.afternoon, 0) as afternoon, coalesce(s.scheduled, 0) as scheduled
      from avail_day a full join sched_day s using (day)
    ), avail_athlete as (
      select athlete_id, count(*) as days, count(*) filter (where morning) as morning,
             count(*) filter (where afternoon) as afternoon, min(day) as first_day, max(day) as last_day
      from avail group by athlete_id
    ), sched_athlete as (
      select athlete_id, sum(sessions) as sessions, sum(minutes) as minutes, min(day) as first_day
      from sched group by athlete_id
    ), athletes as (
      select p.id, coalesce(a.days, 0) as days, coalesce(a.morning, 0) as morning,
             coalesce(a.afternoon, 0) as afternoon, a.last_day,
             coalesce(s.sessions, 0) as sessions, coalesce(s.minutes, 0) as minutes,
             -- giorni di allenamento da quando l'atleta è iscritto, o durante il suo stage
             (select count(*) from days d
               where case
                 when p.stage_from is null and p.athlete_since is null
                   then d.day >= least((p.created_at at time zone 'Europe/Rome')::date, a.first_day, s.first_day)
                 else (case when p.stage_from is null then d.day >= p.athlete_since
                            else d.day between p.stage_from and p.stage_to end)
                   or exists (select 1 from avail v where v.athlete_id = p.id and v.day = d.day)
                   or exists (select 1 from sched v where v.athlete_id = p.id and v.day = d.day)
               end) as offered
      from public.profiles p
      left join avail_athlete a on a.athlete_id = p.id
      left join sched_athlete s on s.athlete_id = p.id
      where p.role = 'athlete' or a.athlete_id is not null or s.athlete_id is not null
    )
    select jsonb_build_object(
      'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from days d), '[]'::jsonb),
      'athletes', coalesce((select jsonb_agg(to_jsonb(x)) from athletes x), '[]'::jsonb)
    )
  );
end;
$$;

-- Giorno per giorno di un atleta, compresi i giorni di allenamento in cui non c'era
create or replace function public.athlete_attendance(p_athlete uuid, d_from date, d_to date)
returns jsonb
language plpgsql stable security invoker set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può vedere le statistiche';
  end if;
  return (
    with days as (
      select a.day from public.availability a
      where a.day between d_from and least(d_to, (now() at time zone 'Europe/Rome')::date)
      union
      select p.day from public.published_trainings(d_from, d_to) p
    ), mine as (
      select a.day, jsonb_agg(a.slot order by a.slot) as slots
      from public.availability a
      where a.athlete_id = p_athlete and a.day in (select day from days)
      group by a.day
    ), trainings as (
      select p.day,
             jsonb_agg(jsonb_build_object(
               'court', p.court, 'start', to_char(p.start_time, 'HH24:MI'), 'end', to_char(p.end_time, 'HH24:MI'),
               'minutes', (extract(epoch from p.end_time - p.start_time) / 60)::int) order by p.start_time) as sessions
      from public.published_trainings(d_from, d_to) p
      where p.athlete_id = p_athlete
      group by p.day
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'day', d.day,
             'slots', coalesce(m.slots, '[]'::jsonb),
             'sessions', coalesce(t.sessions, '[]'::jsonb)) order by d.day desc), '[]'::jsonb)
    from days d
    left join mine m using (day)
    left join trainings t using (day)
    left join public.profiles p on p.id = p_athlete
    where case
      when p.stage_from is null and p.athlete_since is null
        then d.day >= least((p.created_at at time zone 'Europe/Rome')::date,
                            (select min(day) from mine), (select min(day) from trainings))
      else m.day is not null or t.day is not null
        or (case when p.stage_from is null then d.day >= p.athlete_since
                 else d.day between p.stage_from and p.stage_to end)
    end
  );
end;
$$;

commit;

-- Fa vedere subito all'app le nuove colonne e funzioni
notify pgrst, 'reload schema';
