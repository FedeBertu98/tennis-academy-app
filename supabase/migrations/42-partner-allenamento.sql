-- =====================================================================
-- Statistiche: con chi si è allenato un atleta, per gli admin e per chi ha
-- il permesso Statistiche.
-- Solo lettura: aggiunge una funzione e non cambia nessun dato.
-- Si può eseguire anche più di una volta, prima della messa online.
-- Richiede le migration 12, 31 e 32.
--
-- Compagni = atleti nella stessa sessione dell'orario pubblicato, con le stesse
-- regole di published_trainings (migration 31): fino a oggi, senza sessioni
-- annullate, campi occupati e assenti. Gli ospiti non hanno un account e non contano.
-- =====================================================================

-- Una voce per ogni compagno: "sessions" e "last_day" nel periodo, "ever" da sempre.
-- Un solo valore jsonb: non risente del limite di righe dell'API.
create or replace function public.athlete_partners(p_athlete uuid, d_from date, d_to date)
returns jsonb
language plpgsql stable security invoker set search_path = public
as $$
begin
  if not public.has_permission('stats') then
    raise exception 'Solo un amministratore può vedere le statistiche';
  end if;
  return (
    with mine as (
      select t.day, s.n, s.x -> 'athletes' as athletes,
             case when (s.x ->> 'start')::time < time '14:00' then 'mattina' else 'pomeriggio' end as slot
      from public.training_days t,
           jsonb_array_elements(t.published_snapshot -> 'sessions') with ordinality s(x, n)
      where t.published_at is not null
        and t.day <= (now() at time zone 'Europe/Rome')::date
        and coalesce(s.x ->> 'kind', 'training') = 'training'
        and not coalesce((s.x ->> 'cancelled')::boolean, false)
        and s.x -> 'athletes' @> jsonb_build_array(jsonb_build_object('id', p_athlete))
    ), present as (
      select m.day, m.n, (a ->> 'id')::uuid as athlete_id
      from mine m, jsonb_array_elements(m.athletes) a
      where not exists (
        select 1 from public.absences x
        where x.athlete_id = (a ->> 'id')::uuid and x.day = m.day and x.slot = m.slot)
    ), partners as (
      select o.athlete_id as id,
             count(*) filter (where o.day between d_from and d_to) as sessions,
             max(o.day) filter (where o.day between d_from and d_to) as last_day,
             count(*) as ever
      from present me join present o on o.day = me.day and o.n = me.n and o.athlete_id <> me.athlete_id
      where me.athlete_id = p_athlete
      group by o.athlete_id
    )
    select coalesce(jsonb_agg(to_jsonb(p) order by p.sessions desc, p.last_day desc nulls last), '[]'::jsonb)
    from partners p
  );
end;
$$;

revoke execute on function public.athlete_partners(uuid, date, date) from public, anon;
grant execute on function public.athlete_partners(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';
