-- =====================================================================
-- Statistiche: la preparazione fisica accanto al tennis, per gli admin e per
-- chi ha il permesso Statistiche.
-- Solo lettura: aggiunge due funzioni e non cambia nessun dato.
-- Si può eseguire anche più di una volta, prima della messa online.
-- Richiede le migration 14, 32 e 40.
--
-- Le sessioni negative non contano tra le presenze né tra i tipi: il loro
-- numero è a parte. Mattina e pomeriggio sono due presenze.
--
-- "security definer" perché il registro della preparazione lo leggono solo preparatori e
-- admin: chi ha il permesso Statistiche lo vede da queste due funzioni e non può modificarlo.
-- =====================================================================

-- Totali per giorno, per atleta e per tipo. Un solo valore jsonb: non risente del limite di righe dell'API.
create or replace function public.fitness_stats(d_from date, d_to date)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.has_permission('stats') then
    raise exception 'Solo un amministratore può vedere le statistiche';
  end if;
  return (
    with f as (
      select a.athlete_id, a.day, a.slot, a.types, a.negative
      from public.fitness_attendance a
      where a.day between d_from and d_to
    ), days as (
      select day,
             count(distinct athlete_id) filter (where not negative) as athletes,
             count(*) filter (where not negative and slot = 'mattina') as morning,
             count(*) filter (where not negative and slot = 'pomeriggio') as afternoon
      from f group by day
    ), athletes as (
      select athlete_id as id,
             count(*) filter (where not negative) as sessions,
             count(*) filter (where negative) as negative
      from f group by athlete_id
    ), types as (
      select x.name, count(*) as count
      from f, unnest(f.types) as x(name)
      where not f.negative
      group by x.name
    )
    select jsonb_build_object(
      'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from days d), '[]'::jsonb),
      'athletes', coalesce((select jsonb_agg(to_jsonb(a)) from athletes a), '[]'::jsonb),
      'types', coalesce((select jsonb_agg(to_jsonb(t) order by t.count desc, t.name) from types t), '[]'::jsonb)
    )
  );
end;
$$;

-- Le sessioni di un atleta, dalla più recente, negative comprese
create or replace function public.athlete_fitness(p_athlete uuid, d_from date, d_to date)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.has_permission('stats') then
    raise exception 'Solo un amministratore può vedere le statistiche';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'day', f.day, 'slot', f.slot, 'types', f.types, 'note', f.note, 'negative', f.negative)
             order by f.day desc, f.slot desc), '[]'::jsonb)
    from public.fitness_attendance f
    where f.athlete_id = p_athlete and f.day between d_from and d_to
  );
end;
$$;

revoke execute on function public.fitness_stats(date, date), public.athlete_fitness(uuid, date, date) from public, anon;
grant execute on function public.fitness_stats(date, date), public.athlete_fitness(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';
