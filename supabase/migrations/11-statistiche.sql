-- =====================================================================
-- Statistiche delle presenze (solo admin)
--
-- Presenza  = disponibilità segnalata (tabella availability)
-- In orario = atleta inserito in un allenamento dell'orario pubblicato
-- Giorno di allenamento = giorno con almeno un atleta disponibile o in orario
-- Si conta fino a oggi: i giorni futuri possono ancora cambiare.
-- =====================================================================

-- Una riga per ogni allenamento pubblicato e atleta
create or replace function public.published_trainings(d_from date, d_to date)
returns table (day date, athlete_id uuid, court text, start_time time, end_time time)
language sql stable security invoker set search_path = public
as $$
  select t.day, (a ->> 'id')::uuid, s -> 'court' ->> 'name', (s ->> 'start')::time, (s ->> 'end')::time
  from public.training_days t,
       jsonb_array_elements(t.published_snapshot -> 'sessions') s,
       jsonb_array_elements(s -> 'athletes') a
  where t.published_at is not null
    and t.day between d_from and least(d_to, (now() at time zone 'Europe/Rome')::date)
    and coalesce(s ->> 'kind', 'training') = 'training'
$$;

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
             -- giorni di allenamento da quando l'atleta è iscritto
             (select count(*) from days d
               where d.day >= least((p.created_at at time zone 'Europe/Rome')::date, a.first_day, s.first_day)) as offered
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
    where d.day >= least(
      (select (created_at at time zone 'Europe/Rome')::date from public.profiles where id = p_athlete),
      (select min(day) from mine),
      (select min(day) from trainings))
  );
end;
$$;

revoke execute on function
  public.published_trainings(date, date), public.attendance_stats(date, date),
  public.athlete_attendance(uuid, date, date) from public, anon;
grant execute on function
  public.published_trainings(date, date), public.attendance_stats(date, date),
  public.athlete_attendance(uuid, date, date) to authenticated;
