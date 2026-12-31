-- =====================================================================
-- Massimo di sessioni settimanali di ogni atleta.
-- Lo inserisce solo l'admin; lo legge anche chi ha il permesso "Disponibili e
-- orario", che vede gli avvisi. L'atleta e il resto dello staff no.
-- Superarlo non blocca nulla: serve solo per gli avvisi.
-- Si può eseguire anche più di una volta, prima della messa online.
-- Richiede la migration 32.
-- =====================================================================
create table if not exists public.weekly_limits (
  athlete_id    uuid primary key references public.profiles (id) on delete cascade,
  max_sessions  int not null check (max_sessions between 1 and 50),
  updated_at    timestamptz not null default now()
);

alter table public.weekly_limits enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'weekly_limits' and policyname = 'massimo settimanale: gestione admin') then
    create policy "massimo settimanale: gestione admin" on public.weekly_limits
      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'weekly_limits' and policyname = 'massimo settimanale: lettura permesso orario') then
    create policy "massimo settimanale: lettura permesso orario" on public.weekly_limits
      for select to authenticated using ((select public.has_permission('schedule')));
  end if;
end;
$$;
revoke all on public.weekly_limits from public, anon, authenticated;
grant select, insert, update, delete on public.weekly_limits to authenticated;

-- Salva il massimo di un atleta; null lo toglie.
-- Non è "security definer": valgono le regole della tabella qui sopra.
create or replace function public.set_weekly_limit(p_athlete uuid, p_max int)
returns void
language plpgsql set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può impostare il massimo di sessioni';
  end if;
  if p_max is null then
    delete from public.weekly_limits where athlete_id = p_athlete;
    return;
  end if;
  if not exists (select 1 from public.profiles where id = p_athlete and role = 'athlete') then
    raise exception 'Il massimo di sessioni si imposta solo per gli atleti';
  end if;
  insert into public.weekly_limits (athlete_id, max_sessions)
    values (p_athlete, p_max)
    on conflict (athlete_id) do update set max_sessions = excluded.max_sessions, updated_at = now();
end;
$$;
revoke execute on function public.set_weekly_limit(uuid, int) from public, anon;
grant execute on function public.set_weekly_limit(uuid, int) to authenticated;

-- Per ogni atleta con un massimo, nella settimana (lunedì-domenica) del giorno indicato:
--   other_days = sessioni in cui è inserito negli altri giorni, bozze comprese; quelle del
--                giorno stesso le conta la pagina Orario, che le ha già sotto mano.
--                Non contano le sessioni annullate e quelle da cui è assente.
--   booked     = mattine e pomeriggi in cui si è segnato, giorno indicato compreso.
-- Non è "security definer": valgono le regole di lettura delle tabelle.
create or replace function public.weekly_sessions(d date)
returns table (athlete_id uuid, max_sessions int, other_days int, booked int)
language sql stable set search_path = public
as $$
  with week as (select date_trunc('week', d)::date as mon),
  assigned as (
    select sa.athlete_id, count(*)::int as n
    from public.sessions s
    join public.session_athletes sa on sa.session_id = s.id
    where s.day between (select mon from week) and (select mon + 6 from week)
      and s.day <> d
      and s.kind = 'training'
      and s.cancelled_at is null
      and not exists (
        select 1 from public.absences x
        where x.athlete_id = sa.athlete_id and x.day = s.day
          and x.slot = case when s.start_time < time '14:00' then 'mattina' else 'pomeriggio' end)
    group by 1
  ), signed as (
    select a.athlete_id, count(*)::int as n
    from public.availability a
    where a.day between (select mon from week) and (select mon + 6 from week)
    group by 1
  )
  select l.athlete_id, l.max_sessions, coalesce(g.n, 0), coalesce(b.n, 0)
  from public.weekly_limits l
  join public.profiles p on p.id = l.athlete_id and p.role = 'athlete'
  left join assigned g on g.athlete_id = l.athlete_id
  left join signed b on b.athlete_id = l.athlete_id
$$;
revoke execute on function public.weekly_sessions(date) from public, anon;
grant execute on function public.weekly_sessions(date) to authenticated;

-- Fa vedere subito all'app la nuova tabella
notify pgrst, 'reload schema';
