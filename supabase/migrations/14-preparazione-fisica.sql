-- =====================================================================
-- Preparazione fisica: ruolo "preparatore fisico" e registro di chi si è
-- presentato e che tipo di allenamento ha svolto.
-- Si può eseguire anche più di una volta. Richiede la migration 07.
-- =====================================================================

-- Il nuovo ruolo si può usare solo dopo la fine di questo script: per questo sotto
-- viene confrontato come testo.
alter type public.user_role add value if not exists 'trainer';

create or replace function public.is_fitness_staff()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.my_role()::text in ('admin', 'trainer'), false) $$;

-- Tipi di allenamento proposti: l'elenco lo gestiscono preparatori e admin.
create table if not exists public.fitness_types (
  id    bigint generated always as identity primary key,
  name  text not null unique check (name = trim(name) and char_length(name) between 1 and 40)
);
insert into public.fitness_types (name)
select v.name
from (values (1, 'Forza'), (2, 'Resistenza'), (3, 'Velocità'), (4, 'Agilità e coordinazione'),
             (5, 'Mobilità'), (6, 'Prevenzione'), (7, 'Recupero')) as v(pos, name)
where not exists (select 1 from public.fitness_types)
order by v.pos;

-- Una riga per ogni atleta che si è presentato. I tipi sono salvati per nome: togliere
-- un tipo dall'elenco non cambia gli allenamenti già registrati.
create table if not exists public.fitness_attendance (
  id           bigint generated always as identity primary key,
  athlete_id   uuid not null references public.profiles (id) on delete cascade,
  day          date not null,
  slot         text not null check (slot in ('mattina', 'pomeriggio')),
  types        text[] not null check (cardinality(types) between 1 and 20),
  note         text check (char_length(note) <= 300),
  recorded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (athlete_id, day, slot)
);
create index if not exists fitness_attendance_day_idx on public.fitness_attendance (day);

-- Segna presenti più atleti insieme, fino a oggi compreso. Chi era già segnato in quella
-- fascia resta com'era. Restituisce quanti ne ha aggiunti.
create or replace function public.mark_fitness(
  p_day date, p_slot text, p_athletes uuid[], p_types text[], p_note text)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  added int;
begin
  if not public.is_fitness_staff() then
    raise exception 'Solo i preparatori fisici e gli amministratori possono segnare la preparazione.';
  end if;
  if p_day is null or p_day > (now() at time zone 'Europe/Rome')::date then
    raise exception 'Non puoi segnare un giorno futuro.';
  end if;
  insert into public.fitness_attendance (athlete_id, day, slot, types, note, recorded_by)
  select p.id, p_day, p_slot, p_types, nullif(trim(p_note), ''), auth.uid()
  from public.profiles p
  where p.id = any (p_athletes) and p.role = 'athlete'
  on conflict (athlete_id, day, slot) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

-- Atleti tra cui scegliere, con le fasce in cui si sono dati disponibili quel giorno. Il
-- preparatore riceve solo i nomi: email, telefono e gli altri dati del profilo restano riservati.
create or replace function public.fitness_roster(p_day date)
returns table (id uuid, first_name text, last_name text, slots text[])
language sql stable security definer set search_path = public
as $$
  select p.id, p.first_name, p.last_name,
         array(select a.slot from public.availability a where a.athlete_id = p.id and a.day = p_day)
  from public.profiles p
  where public.is_fitness_staff() and p.role = 'athlete' and p.active
  order by p.last_name, p.first_name
$$;

-- Presenti di un giorno, con il nome di chi li ha segnati
create or replace function public.fitness_day(p_day date)
returns table (id bigint, athlete_id uuid, first_name text, last_name text, slot text,
               types text[], note text, recorded_by_name text)
language sql stable security definer set search_path = public
as $$
  select f.id, f.athlete_id, p.first_name, p.last_name, f.slot, f.types, f.note,
         nullif(trim(r.first_name || ' ' || r.last_name), '')
  from public.fitness_attendance f
  join public.profiles p on p.id = f.athlete_id
  left join public.profiles r on r.id = f.recorded_by
  where public.is_fitness_staff() and f.day = p_day
  order by p.last_name, p.first_name
$$;

-- ---------------------------------------------------------------------
-- Sicurezza: vedono e modificano solo i preparatori e gli admin
-- ---------------------------------------------------------------------
alter table public.fitness_types enable row level security;
alter table public.fitness_attendance enable row level security;

drop policy if exists "tipi preparazione: preparatori e admin" on public.fitness_types;
create policy "tipi preparazione: preparatori e admin" on public.fitness_types
  for all to authenticated using (public.is_fitness_staff()) with check (public.is_fitness_staff());
drop policy if exists "preparazione: lettura" on public.fitness_attendance;
create policy "preparazione: lettura" on public.fitness_attendance
  for select to authenticated using (public.is_fitness_staff());
drop policy if exists "preparazione: modifica" on public.fitness_attendance;
create policy "preparazione: modifica" on public.fitness_attendance
  for update to authenticated using (public.is_fitness_staff()) with check (public.is_fitness_staff());
drop policy if exists "preparazione: cancellazione" on public.fitness_attendance;
create policy "preparazione: cancellazione" on public.fitness_attendance
  for delete to authenticated using (public.is_fitness_staff());

revoke all on public.fitness_types, public.fitness_attendance from anon, authenticated;
grant select, insert (name), delete on public.fitness_types to authenticated;
grant select, update (types, note), delete on public.fitness_attendance to authenticated;

revoke execute on function public.is_fitness_staff(), public.mark_fitness(date, text, uuid[], text[], text),
  public.fitness_roster(date), public.fitness_day(date) from public, anon;
grant execute on function public.is_fitness_staff(), public.mark_fitness(date, text, uuid[], text[], text),
  public.fitness_roster(date), public.fitness_day(date) to authenticated;
