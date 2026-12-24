-- =====================================================================
-- Dopo la scadenza: comunicare un'assenza (vale subito) e chiedere di cambiare
-- una presenza già data (serve l'approvazione dell'admin).
-- Assenze, cambi e richieste in ritardo hanno sempre un motivo.
-- Si può eseguire anche più di una volta.
-- =====================================================================

-- Richieste di cambio: la presenza resta com'è finché l'admin non accetta.
-- "slot" è la fascia attuale, "new_slot" quella richiesta (di solito la stessa).
create table if not exists public.change_requests (
  id          bigint generated always as identity primary key,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  slot        text not null check (slot in ('mattina', 'pomeriggio')),
  new_slot    text not null check (new_slot in ('mattina', 'pomeriggio')),
  surface     public.surface not null,
  time_pref   public.time_pref not null,
  time_from   time,
  time_to     time,
  note        text check (char_length(note) <= 300),
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  constraint change_time_pref_valid check (
    (time_pref = 'nessuna')
    or (time_pref = 'dopo'  and time_from is not null)
    or (time_pref = 'prima' and time_to   is not null)
    or (time_pref = 'tra'   and time_from is not null and time_to is not null and time_from < time_to)
  )
);
alter table public.change_requests add column if not exists reason text check (char_length(reason) <= 300);
create index if not exists change_requests_day_idx on public.change_requests (day);
create unique index if not exists change_requests_one_pending
  on public.change_requests (athlete_id, day, slot) where status = 'pending';

-- Assenze: chi si era segnato (o è in orario) e non può più venire
create table if not exists public.absences (
  id          bigint generated always as identity primary key,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  slot        text not null check (slot in ('mattina', 'pomeriggio')),
  reason      text check (char_length(reason) <= 300),
  created_at  timestamptz not null default now(),
  unique (athlete_id, day, slot)
);
create index if not exists absences_day_idx on public.absences (day);

-- Fino a quando si può comunicare un'assenza: l'inizio dell'ultima fascia standard
-- della mattina o del pomeriggio (ora italiana). Non dipende dalle Impostazioni.
create or replace function public.absence_close_for(d date, p_slot text)
returns timestamptz
language sql stable security definer set search_path = public
as $$
  select (d + coalesce(
      (select max((x ->> 'start')::time)
         from jsonb_array_elements(s.standard_slots) x
        where ((x ->> 'start')::time < time '14:00') = (p_slot = 'mattina')),
      case when p_slot = 'mattina' then time '11:00' else time '18:30' end
    )) at time zone 'Europe/Rome'
  from public.settings s where s.id = 1
$$;

create or replace function public.absence_windows(d_from date, d_to date)
returns table (day date, slot text, closes_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select g::date, f.slot, public.absence_close_for(g::date, f.slot)
  from generate_series(d_from, d_to, interval '1 day') g,
       (values ('mattina'), ('pomeriggio')) as f(slot)
$$;

-- L'atleta è nell'orario pubblicato di quella fascia?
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
      and ((s ->> 'start')::time < time '14:00') = (p_slot = 'mattina')
      and (a ->> 'id')::uuid = p_athlete
  )
$$;

-- L'atleta comunica la propria assenza: esce dai disponibili e resta la traccia per lo staff
create or replace function public.declare_absence(p_day date, p_slot text, p_reason text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sessione scaduta, accedi di nuovo';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Scrivi il motivo.';
  end if;
  if now() < public.deadline_for(p_day) or now() >= public.absence_close_for(p_day, p_slot) then
    raise exception 'Non è più possibile comunicare l''assenza dall''app: contatta lo staff.';
  end if;
  if not exists (select 1 from public.availability a where a.athlete_id = me and a.day = p_day and a.slot = p_slot)
     and not public.is_scheduled(me, p_day, p_slot) then
    raise exception 'Non risulti presente in questa sessione.';
  end if;

  delete from public.availability a where a.athlete_id = me and a.day = p_day and a.slot = p_slot;
  -- così, se cambia idea, può chiedere di nuovo di essere inserito
  delete from public.late_requests r
    where r.athlete_id = me and r.day = p_day and r.slot = p_slot and r.status <> 'rejected';
  insert into public.absences (athlete_id, day, slot, reason)
  values (me, p_day, p_slot, left(trim(p_reason), 300))
  on conflict (athlete_id, day, slot) do update set reason = excluded.reason, created_at = now();
end;
$$;

-- L'atleta chiede di cambiare una presenza già data; il termine è quello delle richieste
-- in ritardo. Una nuova richiesta sostituisce quella ancora in attesa.
-- Restituisce false se non c'è nulla da cambiare.
drop function if exists public.request_change(date, text, text, public.surface, public.time_pref, time, time, text);
create or replace function public.request_change(
  p_day date, p_slot text, p_new_slot text, p_surface public.surface, p_time_pref public.time_pref,
  p_time_from time, p_time_to time, p_note text, p_reason text)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  a public.availability;
begin
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Scrivi il motivo.';
  end if;
  if now() < public.deadline_for(p_day)
     or not coalesce(now() < public.late_close_for(p_day, p_slot), false)
     or not coalesce(now() < public.late_close_for(p_day, p_new_slot), false) then
    raise exception 'Non è più possibile chiedere questa modifica: contatta lo staff.';
  end if;
  select * into a from public.availability v
    where v.athlete_id = me and v.day = p_day and v.slot = p_slot;
  if not found then
    raise exception 'Non risulti presente in questa sessione.';
  end if;
  if p_new_slot <> p_slot then
    if not p_new_slot = any (public.day_slots(p_day)) then
      raise exception 'Non ci sono allenamenti in questa fascia.';
    end if;
    if exists (select 1 from public.availability v where v.athlete_id = me and v.day = p_day and v.slot = p_new_slot) then
      raise exception 'Sei già tra i disponibili in quella fascia.';
    end if;
  end if;
  if (a.slot, a.surface, a.time_pref, a.time_from, a.time_to, a.note)
     is not distinct from (p_new_slot, p_surface, p_time_pref, p_time_from, p_time_to, p_note) then
    return false;
  end if;
  delete from public.change_requests c
    where c.athlete_id = me and c.day = p_day and c.slot = p_slot and c.status = 'pending';
  insert into public.change_requests (athlete_id, day, slot, new_slot, surface, time_pref, time_from, time_to, note, reason)
  values (me, p_day, p_slot, p_new_slot, p_surface, p_time_pref, p_time_from, p_time_to, p_note, left(trim(p_reason), 300));
  return true;
end;
$$;

-- L'admin accetta (la presenza cambia) o rifiuta (resta com'era)
create or replace function public.decide_change_request(p_id bigint, p_accept boolean)
returns table (athlete_id uuid, day date, slot text, new_slot text)
language plpgsql security definer set search_path = public
as $$
declare
  r public.change_requests;
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può rispondere alle richieste';
  end if;
  select * into r from public.change_requests q where q.id = p_id for update;
  if not found then
    raise exception 'La richiesta non esiste più: l''atleta l''ha ritirata';
  end if;
  if r.status <> 'pending' then
    raise exception 'Hai già risposto a questa richiesta';
  end if;
  if r.day < (now() at time zone 'Europe/Rome')::date then
    raise exception 'Le giornate passate non sono modificabili';
  end if;

  update public.change_requests q
    set status = case when p_accept then 'accepted' else 'rejected' end, decided_at = now()
    where q.id = p_id;
  if p_accept then
    if r.new_slot <> r.slot then
      if exists (select 1 from public.availability v
                 where v.athlete_id = r.athlete_id and v.day = r.day and v.slot = r.new_slot) then
        raise exception 'L''atleta è già tra i disponibili nella fascia richiesta';
      end if;
      delete from public.late_requests l
        where l.athlete_id = r.athlete_id and l.day = r.day and l.status <> 'rejected';
    end if;
    update public.availability v
      set slot = r.new_slot, surface = r.surface, time_pref = r.time_pref,
          time_from = r.time_from, time_to = r.time_to, note = r.note
      where v.athlete_id = r.athlete_id and v.day = r.day and v.slot = r.slot;
    if not found then
      raise exception 'L''atleta non è più tra i disponibili';
    end if;
  end if;
  return query select r.athlete_id, r.day, r.slot, r.new_slot;
end;
$$;

-- Se l'atleta torna tra i disponibili (richiesta accettata, inserito dall'admin, scadenza riaperta)
-- l'assenza non vale più
create or replace function public.clear_absence()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.absences x
    where x.athlete_id = new.athlete_id and x.day = new.day and x.slot = new.slot;
  return null;
end;
$$;
drop trigger if exists availability_clears_absence on public.availability;
create trigger availability_clears_absence after insert or update of slot on public.availability
  for each row execute function public.clear_absence();

-- Se esce dai disponibili, le sue richieste di cambio in attesa non hanno più senso
create or replace function public.clear_pending_changes()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.change_requests c
    where c.athlete_id = old.athlete_id and c.day = old.day and c.slot = old.slot and c.status = 'pending';
  return null;
end;
$$;
drop trigger if exists availability_clears_changes on public.availability;
create trigger availability_clears_changes after delete on public.availability
  for each row execute function public.clear_pending_changes();

-- Statistiche: chi ha comunicato l'assenza non conta come "in orario"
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
    and not exists (
      select 1 from public.absences x
      where x.athlete_id = (a ->> 'id')::uuid and x.day = t.day
        and x.slot = case when (s ->> 'start')::time < time '14:00' then 'mattina' else 'pomeriggio' end)
$$;

-- ---------------------------------------------------------------------
-- Sicurezza: ognuno legge le proprie assenze, lo staff tutte; si scrive solo con declare_absence
-- ---------------------------------------------------------------------
alter table public.absences enable row level security;
drop policy if exists "assenze: lettura propria o staff" on public.absences;
create policy "assenze: lettura propria o staff" on public.absences
  for select to authenticated using (athlete_id = auth.uid() or public.is_staff());
revoke all on public.absences from anon, authenticated;
grant select on public.absences to authenticated;

-- Richieste di cambio: si scrive solo con le funzioni; l'atleta può ritirare quella in attesa
alter table public.change_requests enable row level security;
drop policy if exists "cambi: lettura propria o staff" on public.change_requests;
create policy "cambi: lettura propria o staff" on public.change_requests
  for select to authenticated using (athlete_id = auth.uid() or public.is_staff());
drop policy if exists "cambi: ritiro" on public.change_requests;
create policy "cambi: ritiro" on public.change_requests
  for delete to authenticated using (athlete_id = auth.uid() and status = 'pending');
revoke all on public.change_requests from anon, authenticated;
grant select, delete on public.change_requests to authenticated;

-- Richieste in ritardo: come nella migration 08, ma il motivo (message) è obbligatorio
drop policy if exists "richieste: invio" on public.late_requests;
create policy "richieste: invio" on public.late_requests
  for insert to authenticated with check (
    athlete_id = auth.uid()
    and trim(message) <> ''
    and now() >= public.deadline_for(day)
    and now() < public.late_close_for(day, slot)
    and slot = any (public.day_slots(day))
    and not exists (
      select 1 from public.availability a
      where a.athlete_id = auth.uid() and a.day = late_requests.day and a.slot = late_requests.slot
    )
  );

revoke execute on function
  public.absence_close_for(date, text), public.absence_windows(date, date),
  public.is_scheduled(uuid, date, text), public.declare_absence(date, text, text),
  public.request_change(date, text, text, public.surface, public.time_pref, time, time, text, text),
  public.decide_change_request(bigint, boolean),
  public.clear_absence(), public.clear_pending_changes(), public.published_trainings(date, date) from public, anon;
grant execute on function
  public.absence_windows(date, date), public.declare_absence(date, text, text),
  public.request_change(date, text, text, public.surface, public.time_pref, time, time, text, text),
  public.decide_change_request(bigint, boolean),
  public.published_trainings(date, date) to authenticated;
