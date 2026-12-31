-- =====================================================================
-- Preparazione fisica: sessione negativa (svolta male o non completata).
-- Resta nel registro ma non conta nel riepilogo del mese. Le presenze già
-- segnate restano normali.
-- Si può eseguire anche più di una volta, prima della messa online.
-- Richiede le migration 14 e 15.
-- =====================================================================
alter table public.fitness_attendance
  add column if not exists negative boolean not null default false;
grant update (negative) on public.fitness_attendance to authenticated;

-- Come nella migration 14, più p_negative. Il valore predefinito fa funzionare anche
-- l'app di prima, finché non è online quella nuova.
drop function if exists public.mark_fitness(date, text, uuid[], text[], text);
create or replace function public.mark_fitness(
  p_day date, p_slot text, p_athletes uuid[], p_types text[], p_note text, p_negative boolean default false)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  added int;
begin
  if not public.is_fitness_staff() then
    raise exception 'Solo i preparatori fisici e gli amministratori possono segnare la preparazione.';
  end if;
  if p_day is null or p_day > (now() at time zone 'Europe/Rome')::date then
    raise exception 'Non puoi segnare un giorno futuro.';
  end if;
  insert into public.fitness_attendance (athlete_id, day, slot, types, note, negative, recorded_by)
  select p.id, p_day, p_slot, p_types, nullif(trim(p_note), ''), coalesce(p_negative, false), auth.uid()
  from public.profiles p
  where p.id = any (p_athletes) and p.role = 'athlete'
  on conflict (athlete_id, day, slot) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

-- Come nella migration 14, più negative (cambiano le colonne restituite: va ricreata)
drop function if exists public.fitness_day(date);
create function public.fitness_day(p_day date)
returns table (id bigint, athlete_id uuid, first_name text, last_name text, slot text,
               types text[], note text, negative boolean, recorded_by_name text)
language sql stable security definer set search_path = public
as $$
  select f.id, f.athlete_id, p.first_name, p.last_name, f.slot, f.types, f.note, f.negative,
         nullif(trim(r.first_name || ' ' || r.last_name), '')
  from public.fitness_attendance f
  join public.profiles p on p.id = f.athlete_id
  left join public.profiles r on r.id = f.recorded_by
  where public.is_fitness_staff() and f.day = p_day
  order by p.last_name, p.first_name
$$;

-- Come nella migration 15, più negative: i conti li fa l'app
create or replace function public.fitness_month(p_month date)
returns table (id uuid, first_name text, last_name text, sessions jsonb)
language sql stable security definer set search_path = public
as $$
  select p.id, p.first_name, p.last_name,
         coalesce(
           jsonb_agg(jsonb_build_object('day', f.day, 'slot', f.slot, 'types', f.types, 'note', f.note,
                                        'negative', f.negative)
                     order by f.day desc, f.slot desc) filter (where f.id is not null),
           '[]'::jsonb)
  from public.profiles p
  left join public.fitness_attendance f
    on f.athlete_id = p.id
   and f.day >= date_trunc('month', p_month)::date
   and f.day < (date_trunc('month', p_month) + interval '1 month')::date
  where public.is_fitness_staff()
  group by p.id
  having count(f.id) > 0 or (p.role = 'athlete' and p.active)
  order by p.last_name, p.first_name
$$;

revoke execute on function public.mark_fitness(date, text, uuid[], text[], text, boolean),
  public.fitness_day(date) from public, anon;
grant execute on function public.mark_fitness(date, text, uuid[], text[], text, boolean),
  public.fitness_day(date) to authenticated;

-- Fa vedere subito all'app la nuova colonna e le nuove funzioni
notify pgrst, 'reload schema';
