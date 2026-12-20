-- =====================================================================
-- App Academy: schema del database (passo 1: account e presenze)
-- Da eseguire una volta nel SQL Editor di Supabase.
-- =====================================================================

-- Ruoli utente
create type public.user_role as enum ('athlete', 'coach', 'admin');

-- Tipo di classifica
create type public.ranking_type as enum ('fitp', 'internazionale', 'nc');

-- Superficie di gioco
create type public.surface as enum ('indifferente', 'terra_rossa', 'cemento');

-- Vincolo di orario indicato dall'atleta
create type public.time_pref as enum ('nessuna', 'dopo', 'prima', 'tra');

-- ---------------------------------------------------------------------
-- Profili (uno per ogni account)
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  role          public.user_role not null default 'athlete',
  first_name    text not null default '',
  last_name     text not null default '',
  email         text,
  phone         text,
  birth_date    date,
  ranking_type  public.ranking_type not null default 'nc',
  ranking_value text,            -- es. "2.4" per FITP, "ATP 350" per internazionale
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Presenze: un atleta segnala a quali sessioni del giorno partecipa
-- ---------------------------------------------------------------------
create table public.availability (
  id          bigint generated always as identity primary key,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  slot        text not null check (slot in ('mattina', 'pomeriggio')),
  surface     public.surface not null default 'indifferente',
  time_pref   public.time_pref not null default 'nessuna',
  time_from   time,              -- "dopo le" / "dalle"
  time_to     time,              -- "prima delle" / "alle"
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (athlete_id, day, slot),
  constraint time_pref_valid check (
    (time_pref = 'nessuna')
    or (time_pref = 'dopo'  and time_from is not null)
    or (time_pref = 'prima' and time_to   is not null)
    or (time_pref = 'tra'   and time_from is not null and time_to is not null and time_from < time_to)
  )
);
create index availability_day_idx on public.availability (day);

-- ---------------------------------------------------------------------
-- Scadenze: entro quando l'atleta deve comunicare la presenza
-- ---------------------------------------------------------------------
-- Regola generale (una sola riga): es. alle 20:00 del giorno prima
create table public.settings (
  id            int primary key default 1 check (id = 1),
  deadline_time time not null default '20:00',
  days_before   int  not null default 1 check (days_before between 0 and 7)
);
insert into public.settings default values;

-- Eccezioni per singola giornata (scadenza diversa dalla regola generale)
create table public.training_days (
  day          date primary key,
  deadline_at  timestamptz,
  updated_at   timestamptz not null default now()
);

-- Scadenza effettiva di una giornata (ora italiana)
create or replace function public.deadline_for(d date)
returns timestamptz
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select deadline_at from public.training_days where day = d),
    ((d - s.days_before) + s.deadline_time) at time zone 'Europe/Rome'
  )
  from public.settings s where s.id = 1
$$;

-- Scadenze di un intervallo di giorni (per mostrare i conti alla rovescia)
create or replace function public.deadlines(d_from date, d_to date)
returns table (day date, deadline_at timestamptz, is_custom boolean)
language sql stable security definer set search_path = public
as $$
  select g::date, public.deadline_for(g::date),
         exists (select 1 from public.training_days t where t.day = g::date and t.deadline_at is not null)
  from generate_series(d_from, d_to, interval '1 day') g
$$;

-- ---------------------------------------------------------------------
-- Funzioni di supporto per i permessi
-- ---------------------------------------------------------------------
create or replace function public.my_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.my_role() = 'admin', false) $$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.my_role() in ('admin', 'coach'), false) $$;

-- Crea il profilo quando qualcuno si registra
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger availability_touch before update on public.availability
  for each row execute function public.touch_updated_at();

-- Solo un admin può cambiare il ruolo di un utente
create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può cambiare i ruoli';
  end if;
  if target = auth.uid() and new_role <> 'admin' then
    raise exception 'Non puoi togliere a te stesso il ruolo di amministratore';
  end if;
  update public.profiles set role = new_role where id = target;
end;
$$;

-- ---------------------------------------------------------------------
-- Sicurezza (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.availability enable row level security;

-- Gli utenti possono modificare solo i propri dati anagrafici, mai il ruolo
revoke update on public.profiles from authenticated, anon;
grant update (first_name, last_name, phone, birth_date, ranking_type, ranking_value)
  on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated, anon;

create policy "profili: lettura propria o staff"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());

create policy "profili: modifica propria"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "presenze: lettura propria o staff"
  on public.availability for select to authenticated
  using (athlete_id = auth.uid() or public.is_staff());

-- L'atleta segna, modifica o toglie le proprie presenze solo prima della scadenza.
-- L'amministratore può sempre intervenire (anche dopo la scadenza).
create policy "presenze: inserimento"
  on public.availability for insert to authenticated
  with check (
    (athlete_id = auth.uid() and now() < public.deadline_for(day))
    or public.is_admin()
  );

create policy "presenze: modifica"
  on public.availability for update to authenticated
  using (
    (athlete_id = auth.uid() and now() < public.deadline_for(day))
    or public.is_admin()
  )
  with check (
    (athlete_id = auth.uid() and now() < public.deadline_for(day))
    or public.is_admin()
  );

create policy "presenze: cancellazione"
  on public.availability for delete to authenticated
  using (
    (athlete_id = auth.uid() and now() < public.deadline_for(day))
    or public.is_admin()
  );

revoke update on public.availability from authenticated, anon;
grant update (surface, time_pref, time_from, time_to, note)
  on public.availability to authenticated;

-- Scadenze: tutti leggono, solo l'admin modifica
alter table public.settings enable row level security;
alter table public.training_days enable row level security;
revoke insert, delete on public.settings from authenticated, anon;

create policy "impostazioni: lettura" on public.settings
  for select to authenticated using (true);
create policy "impostazioni: modifica admin" on public.settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "giornate: lettura" on public.training_days
  for select to authenticated using (true);
create policy "giornate: scrittura admin" on public.training_days
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Permessi espliciti per l'app (i nuovi progetti Supabase non li danno più
-- in automatico alle tabelle create via SQL). La sicurezza riga per riga
-- resta garantita dalle regole RLS sopra.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.profiles to authenticated;
grant update (first_name, last_name, phone, birth_date, ranking_type, ranking_value)
  on public.profiles to authenticated;

grant select, insert, delete on public.availability to authenticated;
grant update (surface, time_pref, time_from, time_to, note)
  on public.availability to authenticated;

grant select on public.settings to authenticated;
grant update (deadline_time, days_before) on public.settings to authenticated;

grant select, insert, update, delete on public.training_days to authenticated;

grant execute on function
  public.my_role(), public.is_admin(), public.is_staff(),
  public.deadline_for(date), public.deadlines(date, date),
  public.set_user_role(uuid, public.user_role)
  to authenticated;

-- ---------------------------------------------------------------------
-- Dopo la tua prima registrazione nell'app, rendi admin il tuo account:
--   update public.profiles set role = 'admin' where email = 'LA_TUA_EMAIL';
-- ---------------------------------------------------------------------
