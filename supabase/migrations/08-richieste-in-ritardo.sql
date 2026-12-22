-- =====================================================================
-- Richieste di presenza in ritardo (dopo la scadenza)
-- =====================================================================

-- Fino a quanti minuti prima dell'inizio dell'allenamento si può chiedere
-- di essere inseriti (0 = fino all'inizio; null = richieste disattivate)
alter table public.settings
  add column late_request_minutes int default 0 check (late_request_minutes between 0 and 2880);
grant update (late_request_minutes) on public.settings to authenticated;

create table public.late_requests (
  id          bigint generated always as identity primary key,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  slot        text not null check (slot in ('mattina', 'pomeriggio')),
  message     text check (char_length(message) <= 300),
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  unique (athlete_id, day, slot)
);
create index late_requests_day_idx on public.late_requests (day);

-- Termine per le richieste in ritardo di una fascia (ora italiana).
-- L'inizio dell'allenamento è la prima fascia standard della mattina o del pomeriggio.
create or replace function public.late_close_for(d date, p_slot text)
returns timestamptz
language sql stable security definer set search_path = public
as $$
  select (d + coalesce(
      (select min((x ->> 'start')::time)
         from jsonb_array_elements(s.standard_slots) x
        where ((x ->> 'start')::time < time '14:00') = (p_slot = 'mattina')),
      case when p_slot = 'mattina' then time '09:00' else time '14:00' end
    )) at time zone 'Europe/Rome' - make_interval(mins => s.late_request_minutes)
  from public.settings s where s.id = 1
$$;

-- Termini di un intervallo di giorni (closes_at null = richieste disattivate)
create or replace function public.late_windows(d_from date, d_to date)
returns table (day date, slot text, closes_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select g::date, f.slot, public.late_close_for(g::date, f.slot)
  from generate_series(d_from, d_to, interval '1 day') g,
       unnest(public.day_slots(g::date)) as f(slot)
$$;

-- L'admin accetta o rifiuta. Se accetta, l'atleta entra tra i disponibili
-- (con il suo messaggio come nota). Una richiesta rifiutata si può ancora accettare.
create or replace function public.decide_late_request(p_id bigint, p_accept boolean)
returns table (athlete_id uuid, day date, slot text)
language plpgsql security definer set search_path = public
as $$
declare
  r public.late_requests;
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può rispondere alle richieste';
  end if;
  select * into r from public.late_requests q where q.id = p_id for update;
  if not found then
    raise exception 'La richiesta non esiste più: l''atleta l''ha ritirata';
  end if;
  if r.status = 'accepted' or (r.status = 'rejected' and not p_accept) then
    raise exception 'Hai già risposto a questa richiesta';
  end if;
  if r.day < (now() at time zone 'Europe/Rome')::date then
    raise exception 'Le giornate passate non sono modificabili';
  end if;

  if p_accept then
    insert into public.availability (athlete_id, day, slot, note)
    values (r.athlete_id, r.day, r.slot, r.message)
    on conflict on constraint availability_athlete_id_day_slot_key do nothing;
  end if;
  update public.late_requests q
    set status = case when p_accept then 'accepted' else 'rejected' end, decided_at = now()
    where q.id = p_id;
  return query select r.athlete_id, r.day, r.slot;
end;
$$;

-- ---------------------------------------------------------------------
-- Sicurezza
-- ---------------------------------------------------------------------
alter table public.late_requests enable row level security;

create policy "richieste: lettura propria o staff" on public.late_requests
  for select to authenticated using (athlete_id = auth.uid() or public.is_staff());

-- Solo dopo la scadenza, entro il termine e se non si è già tra i disponibili
create policy "richieste: invio" on public.late_requests
  for insert to authenticated with check (
    athlete_id = auth.uid()
    and now() >= public.deadline_for(day)
    and now() < public.late_close_for(day, slot)
    and slot = any (public.day_slots(day))
    and not exists (
      select 1 from public.availability a
      where a.athlete_id = auth.uid() and a.day = late_requests.day and a.slot = late_requests.slot
    )
  );

-- L'atleta può ritirare la richiesta finché non ha ricevuto risposta
create policy "richieste: ritiro" on public.late_requests
  for delete to authenticated using (athlete_id = auth.uid() and status = 'pending');

-- Lo stato lo cambia solo decide_late_request
revoke all on public.late_requests from anon, authenticated;
grant select, delete on public.late_requests to authenticated;
grant insert (athlete_id, day, slot, message) on public.late_requests to authenticated;

revoke execute on function
  public.late_close_for(date, text), public.late_windows(date, date),
  public.decide_late_request(bigint, boolean) from public, anon;
grant execute on function
  public.late_close_for(date, text), public.late_windows(date, date),
  public.decide_late_request(bigint, boolean) to authenticated;
