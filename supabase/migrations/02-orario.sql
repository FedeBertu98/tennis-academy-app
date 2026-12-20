-- =====================================================================
-- Passo 2: campi, sessioni, assegnazioni e pubblicazione dell'orario
-- =====================================================================

-- Campi dell'academy
create table public.courts (
  id          bigint generated always as identity primary key,
  name        text not null,
  surface     public.surface not null check (surface <> 'indifferente'),
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- Sessioni di allenamento: un campo, un giorno, un orario
create table public.sessions (
  id          bigint generated always as identity primary key,
  day         date not null,
  court_id    bigint not null references public.courts (id) on delete restrict,
  start_time  time not null,
  end_time    time not null,
  label       text,
  created_at  timestamptz not null default now(),
  constraint session_time_valid check (start_time < end_time)
);
create index sessions_day_idx on public.sessions (day);

create table public.session_athletes (
  session_id  bigint not null references public.sessions (id) on delete cascade,
  athlete_id  uuid   not null references public.profiles (id) on delete cascade,
  primary key (session_id, athlete_id)
);

create table public.session_coaches (
  session_id  bigint not null references public.sessions (id) on delete cascade,
  coach_id    uuid   not null references public.profiles (id) on delete cascade,
  primary key (session_id, coach_id)
);

-- Pubblicazione: una "fotografia" dell'orario che vedono atleti e allenatori
alter table public.training_days
  add column published_at       timestamptz,
  add column published_snapshot jsonb;

-- ---------------------------------------------------------------------
-- Pubblica l'orario di un giorno (solo admin)
-- ---------------------------------------------------------------------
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
  if not exists (select 1 from public.sessions where day = d) then
    raise exception 'Non ci sono sessioni da pubblicare';
  end if;
  if exists (
    select 1 from public.sessions s
    where s.day = d and not exists (select 1 from public.session_coaches c where c.session_id = s.id)
  ) then
    raise exception 'Ogni sessione deve avere almeno un allenatore';
  end if;

  select jsonb_build_object('sessions', coalesce(jsonb_agg(x order by x->>'court_order', x->>'start'), '[]'::jsonb))
  into snap
  from (
    select jsonb_build_object(
      'id', s.id,
      'court', jsonb_build_object('id', c.id, 'name', c.name, 'surface', c.surface),
      'court_order', lpad(c.sort_order::text, 4, '0') || lpad(c.id::text, 8, '0'),
      'start', to_char(s.start_time, 'HH24:MI'),
      'end', to_char(s.end_time, 'HH24:MI'),
      'label', s.label,
      'athletes', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.last_name || ' ' || p.first_name)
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

create or replace function public.unpublish_day(d date)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può ritirare l''orario';
  end if;
  update public.training_days
    set published_at = null, published_snapshot = null, updated_at = now()
    where day = d;
end;
$$;

-- ---------------------------------------------------------------------
-- Sicurezza
-- ---------------------------------------------------------------------
alter table public.courts enable row level security;
alter table public.sessions enable row level security;
alter table public.session_athletes enable row level security;
alter table public.session_coaches enable row level security;

create policy "campi: lettura" on public.courts
  for select to authenticated using (true);
create policy "campi: gestione admin" on public.courts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Le bozze dell'orario le vede e modifica solo l'admin;
-- atleti e allenatori leggono la versione pubblicata (training_days.published_snapshot)
create policy "sessioni: admin" on public.sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "sessioni atleti: admin" on public.session_athletes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "sessioni allenatori: admin" on public.session_coaches
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.courts to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;
grant select, insert, delete on public.session_athletes to authenticated;
grant select, insert, delete on public.session_coaches to authenticated;
grant execute on function public.publish_day(date), public.unpublish_day(date) to authenticated;
