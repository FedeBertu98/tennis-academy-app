-- =====================================================================
-- Ospiti: superficie preferita, esigenze di orario e nota, come per gli atleti.
-- Gli ospiti già inseriti restano senza preferenze.
-- Si può eseguire anche più di una volta, prima della messa online.
-- Richiede le migration 21 e 28.
-- =====================================================================
alter table public.guests
  add column if not exists surface   text not null default 'indifferente',
  add column if not exists time_pref public.time_pref not null default 'nessuna',
  add column if not exists time_from time,
  add column if not exists time_to   time,
  add column if not exists note      text;

alter table public.guests drop constraint if exists guests_time_pref_valid;
alter table public.guests add constraint guests_time_pref_valid check (
  (time_pref = 'nessuna')
  or (time_pref = 'dopo'  and time_from is not null)
  or (time_pref = 'prima' and time_to   is not null)
  or (time_pref = 'tra'   and time_from is not null and time_to is not null and time_from < time_to)
);
alter table public.guests drop constraint if exists guests_note_valid;
alter table public.guests add constraint guests_note_valid check (char_length(note) <= 300);

drop trigger if exists guests_check_surface on public.guests;
create trigger guests_check_surface before insert or update of surface on public.guests
  for each row execute function public.check_surface();

-- Come nella migration 21, più le superfici preferite dagli ospiti
create or replace function public.keep_used_surface()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.courts c where c.surface = old.key)
     or exists (select 1 from public.availability a where a.surface = old.key)
     or exists (select 1 from public.change_requests r where r.surface = old.key)
     or exists (select 1 from public.guests g where g.surface = old.key)
     or exists (select 1 from public.training_days t
                where t.published_snapshot @> jsonb_build_object('sessions',
                  jsonb_build_array(jsonb_build_object('court', jsonb_build_object('surface', old.key))))) then
    raise exception 'Questa superficie è già stata usata: puoi solo renderla non utilizzabile.';
  end if;
  return old;
end;
$$;

-- Fa vedere subito all'app le nuove colonne
notify pgrst, 'reload schema';
