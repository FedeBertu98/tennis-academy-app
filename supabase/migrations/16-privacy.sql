-- =====================================================================
-- Privacy:
-- 1. email, telefono e data di nascita li leggono solo l'interessato e gli admin;
-- 2. chi viene eliminato sparisce anche dagli orari già pubblicati.
-- Da eseguire DOPO che la nuova versione dell'app è online. Si può eseguire
-- anche più di una volta. Richiede le migration fino alla 10.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Contatti e data di nascita
-- ---------------------------------------------------------------------
-- La lettura diretta della tabella non comprende più email, phone e birth_date.
-- Una colonna aggiunta in futuro va aggiunta anche qui, se l'app deve leggerla.
revoke select on public.profiles from authenticated, anon;
grant select (id, role, first_name, last_name, ranking_type, ranking_value, sex, active, language,
              announcements_seen_at, created_at, updated_at)
  on public.profiles to authenticated;

-- Profili completi: il proprio, oppure tutti per gli admin.
create or replace function public.full_profiles()
returns setof public.profiles
language sql stable security definer set search_path = public
as $$
  select * from public.profiles p where p.id = auth.uid() or public.is_admin()
$$;
revoke execute on function public.full_profiles() from public, anon;
grant execute on function public.full_profiles() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Orari pubblicati
-- ---------------------------------------------------------------------
-- Toglie dagli orari pubblicati atleti e allenatori che non hanno più un profilo.
create or replace function public.purge_deleted_from_schedules()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.training_days t
  set published_snapshot = jsonb_set(t.published_snapshot, '{sessions}', (
    select coalesce(jsonb_agg(
             s.x || jsonb_build_object(
               'athletes', (select coalesce(jsonb_agg(a.x order by a.n), '[]'::jsonb)
                            from jsonb_array_elements(s.x -> 'athletes') with ordinality a(x, n)
                            where exists (select 1 from public.profiles p where p.id = (a.x ->> 'id')::uuid)),
               'coaches',  (select coalesce(jsonb_agg(c.x order by c.n), '[]'::jsonb)
                            from jsonb_array_elements(s.x -> 'coaches') with ordinality c(x, n)
                            where exists (select 1 from public.profiles p where p.id = (c.x ->> 'id')::uuid)))
             order by s.n), '[]'::jsonb)
    from jsonb_array_elements(t.published_snapshot -> 'sessions') with ordinality s(x, n)))
  where exists (
    select 1
    from jsonb_array_elements(t.published_snapshot -> 'sessions') s(x),
         jsonb_array_elements((s.x -> 'athletes') || (s.x -> 'coaches')) person(x)
    where not exists (select 1 from public.profiles p where p.id = (person.x ->> 'id')::uuid)
  );
  return null;
end;
$$;
revoke execute on function public.purge_deleted_from_schedules() from public, anon, authenticated;

drop trigger if exists profiles_purge_schedules on public.profiles;
create trigger profiles_purge_schedules after delete on public.profiles
  for each statement execute function public.purge_deleted_from_schedules();

-- Pulisce subito gli orari che contengono utenti eliminati in passato
-- (un'eliminazione che non tocca nessuna riga fa comunque scattare il trigger).
delete from public.profiles where false;

-- Fa vedere subito all'app la nuova funzione
notify pgrst, 'reload schema';
