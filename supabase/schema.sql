-- =====================================================================
-- App Academy: schema del database (passo 1: account e presenze)
-- Da eseguire una volta nel SQL Editor di Supabase.
-- =====================================================================

-- Ruoli utente
create type public.user_role as enum ('athlete', 'coach', 'admin');

-- Tipo di classifica
create type public.ranking_type as enum ('fitp', 'internazionale', 'nc');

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
  note        text,
  created_at  timestamptz not null default now(),
  unique (athlete_id, day, slot)
);
create index availability_day_idx on public.availability (day);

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

-- L'atleta segna/toglie le proprie presenze solo da oggi in avanti
create policy "presenze: inserimento proprio"
  on public.availability for insert to authenticated
  with check (
    (athlete_id = auth.uid() and day >= (now() at time zone 'Europe/Rome')::date)
    or public.is_admin()
  );

create policy "presenze: cancellazione propria"
  on public.availability for delete to authenticated
  using (
    (athlete_id = auth.uid() and day >= (now() at time zone 'Europe/Rome')::date)
    or public.is_admin()
  );

revoke update on public.availability from authenticated, anon;

-- ---------------------------------------------------------------------
-- Dopo la tua prima registrazione nell'app, rendi admin il tuo account:
--   update public.profiles set role = 'admin' where email = 'LA_TUA_EMAIL';
-- ---------------------------------------------------------------------
