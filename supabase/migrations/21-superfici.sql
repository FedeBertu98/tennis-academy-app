-- =====================================================================
-- Superfici dei campi: l'elenco diventa modificabile dall'admin (pagina Campi).
-- "active" = utilizzabile per creare nuovi campi.
-- Da eseguire PRIMA di mettere online la nuova versione dell'app: quella
-- vecchia continua a funzionare. Si può eseguire anche più di una volta.
-- Richiede le migration fino alla 20.
-- =====================================================================

create table if not exists public.surfaces (
  key         text primary key default 's_' || replace(gen_random_uuid()::text, '-', '')
              check (key ~ '^[a-z0-9_]{1,40}$' and key <> 'indifferente'),
  name        text not null check (char_length(trim(name)) between 1 and 30),
  -- vuoto per terra rossa e cemento, che hanno i colori di sempre
  color       text check (color ~ '^#[0-9a-f]{6}$'),
  active      boolean not null default true,
  created_at  timestamptz not null default clock_timestamp()
);
create unique index if not exists surfaces_name_idx on public.surfaces (lower(name));

-- Solo la prima volta, così non torna ciò che l'admin ha tolto
insert into public.surfaces (key, name, color, active)
select * from (values
  ('terra_rossa',    'Terra rossa',    null,      true),
  ('cemento',        'Cemento',        null,      true),
  ('erba',           'Erba',           '#2f7d4f', false),
  ('erba_sintetica', 'Erba sintetica', '#0f766e', false),
  ('moquette',       'Moquette',       '#2b5fa8', false)
) as v
where not exists (select 1 from public.surfaces);

-- Le colonne passano dall'elenco fisso al testo (i trigger che le usano vengono ricreati sotto)
drop trigger if exists availability_check_surface on public.availability;
drop trigger if exists change_requests_check_surface on public.change_requests;
alter table public.courts drop constraint if exists courts_surface_check;
alter table public.courts alter column surface type text using surface::text;
alter table public.courts drop constraint if exists courts_surface_fkey;
alter table public.courts add constraint courts_surface_fkey
  foreign key (surface) references public.surfaces (key) on delete restrict;

alter table public.availability alter column surface drop default;
alter table public.availability alter column surface type text using surface::text;
alter table public.availability alter column surface set default 'indifferente';
alter table public.change_requests alter column surface type text using surface::text;

-- Preferenze degli atleti: "indifferente" oppure una superficie dell'elenco
create or replace function public.check_surface()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.surface <> 'indifferente' and not exists (select 1 from public.surfaces s where s.key = new.surface) then
    raise exception 'Superficie non valida';
  end if;
  return new;
end;
$$;
create trigger availability_check_surface before insert or update of surface on public.availability
  for each row execute function public.check_surface();
create trigger change_requests_check_surface before insert or update of surface on public.change_requests
  for each row execute function public.check_surface();

-- Una superficie già usata non si elimina: basta renderla non utilizzabile
create or replace function public.keep_used_surface()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.courts c where c.surface = old.key)
     or exists (select 1 from public.availability a where a.surface = old.key)
     or exists (select 1 from public.change_requests r where r.surface = old.key)
     or exists (select 1 from public.training_days t
                where t.published_snapshot @> jsonb_build_object('sessions',
                  jsonb_build_array(jsonb_build_object('court', jsonb_build_object('surface', old.key))))) then
    raise exception 'Questa superficie è già stata usata: puoi solo renderla non utilizzabile.';
  end if;
  return old;
end;
$$;
drop trigger if exists surfaces_keep_used on public.surfaces;
create trigger surfaces_keep_used before delete on public.surfaces
  for each row execute function public.keep_used_surface();

-- Richiesta di cambio: come nella migration 12, con la superficie come testo
drop function if exists public.request_change(date, text, text, public.surface, public.time_pref, time, time, text, text);
create or replace function public.request_change(
  p_day date, p_slot text, p_new_slot text, p_surface text, p_time_pref public.time_pref,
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

-- ---------------------------------------------------------------------
-- Sicurezza: tutti leggono (servono nomi e colori), solo l'admin modifica
-- ---------------------------------------------------------------------
alter table public.surfaces enable row level security;
drop policy if exists "superfici: lettura" on public.surfaces;
create policy "superfici: lettura" on public.surfaces
  for select to authenticated using (true);
drop policy if exists "superfici: gestione admin" on public.surfaces;
create policy "superfici: gestione admin" on public.surfaces
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.surfaces from anon, authenticated;
grant select, delete on public.surfaces to authenticated;
grant insert (name, color), update (name, color, active) on public.surfaces to authenticated;

revoke execute on function
  public.check_surface(), public.keep_used_surface(),
  public.request_change(date, text, text, text, public.time_pref, time, time, text, text) from public, anon;
grant execute on function
  public.request_change(date, text, text, text, public.time_pref, time, time, text, text) to authenticated;
