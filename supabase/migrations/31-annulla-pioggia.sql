-- =====================================================================
-- Annullare allenamenti per pioggia
-- L'admin annulla una o più sessioni di un orario già pubblicato: restano
-- visibili come annullate, non contano nelle statistiche e si possono
-- ripristinare. Le notifiche le manda l'app.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
alter table public.sessions
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancel_message text check (char_length(cancel_message) between 1 and 200);

-- Annulla o ripristina sessioni di un giorno, nella bozza e nell'orario pubblicato insieme, senza
-- pubblicare le altre modifiche in bozza. Restituisce le sessioni pubblicate che sono cambiate.
create or replace function public.set_sessions_cancelled(
  d date, p_ids bigint[], p_cancelled boolean, p_message text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  snap jsonb;
  changed jsonb;
  changed_ids bigint[];
  msg text := case when p_cancelled then nullif(left(trim(p_message), 200), '') end;
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può annullare gli allenamenti';
  end if;
  if d < (now() at time zone 'Europe/Rome')::date then
    raise exception 'Le giornate passate non sono modificabili';
  end if;

  select published_snapshot into snap from public.training_days
    where day = d and published_at is not null for update;
  if snap is null and p_cancelled then
    raise exception 'L''orario di questo giorno non è pubblicato';
  end if;

  select coalesce(jsonb_agg(s.x || jsonb_build_object('cancelled', p_cancelled, 'cancel_message', msg) order by s.n), '[]'::jsonb),
         coalesce(array_agg((s.x ->> 'id')::bigint), '{}')
    into changed, changed_ids
    from jsonb_array_elements(snap -> 'sessions') with ordinality s(x, n)
    where (s.x ->> 'id')::bigint = any (p_ids)
      and coalesce(s.x ->> 'kind', 'training') = 'training'
      and coalesce((s.x ->> 'cancelled')::boolean, false) <> p_cancelled;

  -- nel frattempo un atleta può essere stato messo in un altro allenamento alla stessa ora
  if not p_cancelled and exists (
    select 1
    from jsonb_array_elements(changed) a,
         jsonb_array_elements(snap -> 'sessions') b,
         jsonb_array_elements(a -> 'athletes') pa,
         jsonb_array_elements(b -> 'athletes') pb
    where a ->> 'id' <> b ->> 'id'
      and pa ->> 'id' = pb ->> 'id'
      and a ->> 'start' < b ->> 'end' and b ->> 'start' < a ->> 'end'
      and not coalesce((b ->> 'cancelled')::boolean, false)
  ) then
    raise exception 'Un atleta è già in un altro allenamento alla stessa ora: toglilo da lì, pubblica e poi ripristina';
  end if;

  if changed_ids <> '{}' then
    update public.training_days t
      set published_snapshot = jsonb_set(t.published_snapshot, '{sessions}', (
            select jsonb_agg(
                     case when (s.x ->> 'id')::bigint = any (changed_ids)
                       then s.x || jsonb_build_object('cancelled', p_cancelled, 'cancel_message', msg)
                       else s.x end order by s.n)
            from jsonb_array_elements(t.published_snapshot -> 'sessions') with ordinality s(x, n))),
          updated_at = now()
      where t.day = d;
  end if;

  update public.sessions s
    set cancelled_at = case when p_cancelled then now() end, cancel_message = msg
    where s.day = d and s.kind = 'training'
      -- si ripristina anche ciò che è rimasto annullato in un orario poi ritirato
      and s.id = any (case when p_cancelled then changed_ids else p_ids end);
  return changed;
end;
$$;

-- Come nella migration 28, più le sessioni annullate: restano annullate se si pubblica un
-- aggiornamento e non bloccano la pubblicazione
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
    where s.day = d and s.kind = 'training' and s.cancelled_at is null
      and not exists (select 1 from public.session_coaches c where c.session_id = s.id)
  ) then
    raise exception 'Ogni sessione deve avere almeno un allenatore';
  end if;
  if exists (
    select 1 from public.sessions s join public.courts c on c.id = s.court_id
    where s.day = d and s.kind = 'training' and s.cancelled_at is null
      and (select count(*) from public.session_athletes sa where sa.session_id = s.id)
          + (select count(*) from public.session_guests g where g.session_id = s.id) > c.max_athletes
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
      'cancelled', s.cancelled_at is not null,
      'cancel_message', s.cancel_message,
      'athletes', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.last_name || ' ' || p.first_name, 'note', sa.note)
                         order by p.last_name, p.first_name)
        from public.session_athletes sa join public.profiles p on p.id = sa.athlete_id
        where sa.session_id = s.id), '[]'::jsonb),
      'guests', coalesce((
        select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'level', g.level, 'note', sg.note)
                         order by g.name, g.id)
        from public.session_guests sg join public.guests g on g.id = sg.guest_id
        where sg.session_id = s.id), '[]'::jsonb),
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

-- Come nella migration 12, senza gli allenamenti annullati
create or replace function public.is_scheduled(p_athlete uuid, d date, p_slot text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.training_days t,
         jsonb_array_elements(t.published_snapshot -> 'sessions') s,
         jsonb_array_elements(s -> 'athletes') a
    where t.day = d and t.published_at is not null
      and coalesce(s ->> 'kind', 'training') = 'training'
      and not coalesce((s ->> 'cancelled')::boolean, false)
      and ((s ->> 'start')::time < time '14:00') = (p_slot = 'mattina')
      and (a ->> 'id')::uuid = p_athlete
  )
$$;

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
    and not coalesce((s ->> 'cancelled')::boolean, false)
    and not exists (
      select 1 from public.absences x
      where x.athlete_id = (a ->> 'id')::uuid and x.day = t.day
        and x.slot = case when (s ->> 'start')::time < time '14:00' then 'mattina' else 'pomeriggio' end)
$$;

revoke execute on function public.set_sessions_cancelled(date, bigint[], boolean, text) from public, anon;
grant execute on function public.set_sessions_cancelled(date, bigint[], boolean, text) to authenticated;

-- Fa vedere subito all'app le nuove colonne
notify pgrst, 'reload schema';
