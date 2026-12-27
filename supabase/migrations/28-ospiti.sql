-- =====================================================================
-- Ospiti: chi viene per un solo allenamento, senza account
-- L'admin li aggiunge tra i disponibili di un giorno (mattina o pomeriggio) e
-- poi li inserisce nelle sessioni come gli atleti. Contano nel massimo di
-- atleti del campo. Nell'orario pubblicato stanno in "guests", separati da
-- "athletes": così statistiche e notifiche non li vedono.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
create table if not exists public.guests (
  id          bigint generated always as identity primary key,
  day         date not null,
  slot        text not null check (slot in ('mattina', 'pomeriggio')),
  name        text not null check (name = trim(name) and char_length(name) between 1 and 60),
  level       text check (level = trim(level) and char_length(level) between 1 and 30),
  created_at  timestamptz not null default now()
);
create index if not exists guests_day_idx on public.guests (day);

create table if not exists public.session_guests (
  session_id  bigint not null references public.sessions (id) on delete cascade,
  guest_id    bigint not null references public.guests (id) on delete cascade,
  note        text,
  primary key (session_id, guest_id)
);
create index if not exists session_guests_guest_idx on public.session_guests (guest_id);

-- I disponibili li leggono admin e allenatori; le bozze dell'orario solo l'admin
alter table public.guests enable row level security;
alter table public.session_guests enable row level security;
drop policy if exists "ospiti: lettura staff" on public.guests;
create policy "ospiti: lettura staff" on public.guests
  for select to authenticated using (public.my_role()::text in ('admin', 'coach'));
drop policy if exists "ospiti: gestione admin" on public.guests;
create policy "ospiti: gestione admin" on public.guests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "sessioni ospiti: admin" on public.session_guests;
create policy "sessioni ospiti: admin" on public.session_guests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.guests, public.session_guests from public, anon, authenticated;
grant select, insert, delete on public.guests to authenticated;
grant select, insert, delete, update (note) on public.session_guests to authenticated;

-- Come nella migration 27, più gli ospiti nel conteggio e nell'orario pubblicato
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

-- Fa vedere subito all'app le nuove tabelle
notify pgrst, 'reload schema';
