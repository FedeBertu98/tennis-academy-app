-- =====================================================================
-- Passo 2 (seconda parte): campi occupati, note per atleta,
-- fasce standard e notifiche push
-- =====================================================================

-- Una "sessione" può anche essere un blocco "campo occupato"
alter table public.sessions
  add column kind text not null default 'training' check (kind in ('training', 'blocked'));

-- Nota per atleta nella sessione (es. "h.10", "1H", "30min")
alter table public.session_athletes add column note text;
grant update (note) on public.session_athletes to authenticated;
create policy "sessioni atleti: modifica admin" on public.session_athletes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Fasce standard (orari di inizio) e durata della sessione
alter table public.settings
  add column standard_starts text[] not null default array['09:00','11:00','14:00','15:30','17:00','18:30'],
  add column session_minutes int  not null default 90 check (session_minutes between 15 and 300);
grant update (standard_starts, session_minutes) on public.settings to authenticated;

-- Pubblicazione aggiornata: include campi occupati e note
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

-- ---------------------------------------------------------------------
-- Notifiche push
-- ---------------------------------------------------------------------
create table public.push_subscriptions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;

create policy "push: lettura propria" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "push: cancellazione propria o admin" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());
grant select, delete on public.push_subscriptions to authenticated;

-- Salva l'iscrizione del dispositivo per l'utente corrente
-- (se il dispositivo era di un altro utente, passa a quello attuale)
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

-- Dispositivi da avvisare per l'orario pubblicato di un giorno (solo admin)
create or replace function public.push_targets(d date)
returns table (id bigint, endpoint text, p256dh text, auth text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore';
  end if;
  return query
    with snap as (
      select published_snapshot s from public.training_days where day = d and published_at is not null
    ), people as (
      select (p->>'id')::uuid as uid
      from snap, jsonb_array_elements(snap.s->'sessions') sess,
           lateral (
             select jsonb_array_elements(sess->'athletes') p
             union all
             select jsonb_array_elements(sess->'coaches')
           ) x
    )
    select ps.id, ps.endpoint, ps.p256dh, ps.auth
    from public.push_subscriptions ps
    where ps.user_id in (select uid from people);
end;
$$;

grant execute on function
  public.save_push_subscription(text, text, text),
  public.push_targets(date)
  to authenticated;
