-- =====================================================================
-- Numero minimo e massimo di atleti per campo, deciso dall'admin
-- Vuoto = nessun limite. Sotto il minimo l'app avvisa soltanto; sopra il
-- massimo l'orario non si può pubblicare (controllo in publish_day).
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
alter table public.courts
  add column if not exists min_athletes smallint,
  add column if not exists max_athletes smallint;

alter table public.courts drop constraint if exists courts_athletes_check;
alter table public.courts add constraint courts_athletes_check check (
  (min_athletes is null or min_athletes between 1 and 50)
  and (max_athletes is null or max_athletes between 1 and 50)
  and (min_athletes is null or max_athletes is null or min_athletes <= max_athletes)
);

-- Come nella migration 03, più il controllo sul massimo di atleti
create or replace function public.publish_day(d date)
returns timestamptz
language plpgsql security definer set search_path = public
as $$
declare
  snap jsonb;
  ts timestamptz := now();
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può pubblicare l''orario';
  end if;
  if not exists (select 1 from public.sessions where day = d and kind = 'training') then
    raise exception 'Non ci sono sessioni da pubblicare';
  end if;
  if exists (
    select 1 from public.sessions s
    where s.day = d and s.kind = 'training'
      and not exists (select 1 from public.session_coaches c where c.session_id = s.id)
  ) then
    raise exception 'Ogni sessione deve avere almeno un allenatore';
  end if;
  if exists (
    select 1 from public.sessions s join public.courts c on c.id = s.court_id
    where s.day = d and s.kind = 'training'
      and (select count(*) from public.session_athletes sa where sa.session_id = s.id) > c.max_athletes
  ) then
    raise exception 'Una sessione supera il numero massimo di atleti del campo';
  end if;

  select jsonb_build_object('sessions', coalesce(jsonb_agg(x order by x->>'court_order', x->>'start'), '[]'::jsonb))
  into snap
  from (
    select jsonb_build_object(
      'id', s.id,
      'kind', s.kind,
      'court', jsonb_build_object('id', c.id, 'name', c.name, 'surface', c.surface),
      'court_order', lpad(c.sort_order::text, 4, '0') || lpad(c.id::text, 8, '0'),
      'start', to_char(s.start_time, 'HH24:MI'),
      'end', to_char(s.end_time, 'HH24:MI'),
      'label', s.label,
      'athletes', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.last_name || ' ' || p.first_name, 'note', sa.note)
                         order by p.last_name, p.first_name)
        from public.session_athletes sa join public.profiles p on p.id = sa.athlete_id
        where sa.session_id = s.id), '[]'::jsonb),
      'coaches', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.last_name || ' ' || p.first_name)
                         order by p.last_name, p.first_name)
        from public.session_coaches sc join public.profiles p on p.id = sc.coach_id
        where sc.session_id = s.id), '[]'::jsonb)
    ) as x
    from public.sessions s join public.courts c on c.id = s.court_id
    where s.day = d
  ) q;

  insert into public.training_days (day, published_at, published_snapshot)
  values (d, ts, snap)
  on conflict (day) do update
    set published_at = excluded.published_at,
        published_snapshot = excluded.published_snapshot,
        updated_at = now();
  return ts;
end;
$$;

-- Fa vedere subito all'app le nuove colonne
notify pgrst, 'reload schema';
