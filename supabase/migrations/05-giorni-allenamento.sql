-- =====================================================================
-- Giorni e fasce di allenamento: regola settimanale + eccezioni per giorno
-- =====================================================================

-- Regola settimanale: per ogni giorno (1 = lunedì … 7 = domenica) le fasce attive
alter table public.settings
  add column weekly_slots jsonb not null default
    '{"1":["mattina","pomeriggio"],"2":["mattina","pomeriggio"],"3":["mattina","pomeriggio"],
      "4":["mattina","pomeriggio"],"5":["mattina","pomeriggio"],"6":[],"7":[]}'::jsonb;
grant update (weekly_slots) on public.settings to authenticated;

-- Eccezione per un giorno preciso (null = segue la regola settimanale; {} = chiuso)
alter table public.training_days add column slots text[];

-- Fasce attive in un giorno
create or replace function public.day_slots(d date)
returns text[]
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select t.slots from public.training_days t where t.day = d),
    (select array(select jsonb_array_elements_text(s.weekly_slots -> extract(isodow from d)::int::text))
       from public.settings s where s.id = 1),
    array[]::text[]
  )
$$;
grant execute on function public.day_slots(date) to authenticated;

-- Scadenze + fasce attive per un intervallo di giorni
drop function if exists public.deadlines(date, date);
create function public.deadlines(d_from date, d_to date)
returns table (day date, deadline_at timestamptz, is_custom boolean, slots text[])
language sql stable security definer set search_path = public
as $$
  select g::date, public.deadline_for(g::date),
         exists (select 1 from public.training_days t where t.day = g::date and t.deadline_at is not null),
         public.day_slots(g::date)
  from generate_series(d_from, d_to, interval '1 day') g
$$;
grant execute on function public.deadlines(date, date) to authenticated;

-- L'atleta può segnarsi solo nelle fasce in cui ci sono allenamenti
drop policy "presenze: inserimento" on public.availability;
create policy "presenze: inserimento"
  on public.availability for insert to authenticated
  with check (
    (athlete_id = auth.uid() and now() < public.deadline_for(day) and slot = any (public.day_slots(day)))
    or public.is_admin()
  );
