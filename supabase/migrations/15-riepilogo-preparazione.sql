-- =====================================================================
-- Riepilogo mensile della preparazione fisica: quante volte è venuto ogni
-- atleta e che allenamenti ha svolto.
-- Si può eseguire anche più di una volta. Richiede la migration 14.
-- =====================================================================

-- Una riga per atleta, con i suoi allenamenti in "sessions" (dal più recente): così anche un
-- mese pieno resta sotto le 1000 righe che Supabase restituisce al massimo. Chi non è mai
-- venuto compare con l'elenco vuoto; chi è disattivato compare solo se nel mese è venuto.
create or replace function public.fitness_month(p_month date)
returns table (id uuid, first_name text, last_name text, sessions jsonb)
language sql stable security definer set search_path = public
as $$
  select p.id, p.first_name, p.last_name,
         coalesce(
           jsonb_agg(jsonb_build_object('day', f.day, 'slot', f.slot, 'types', f.types, 'note', f.note)
                     order by f.day desc, f.slot desc) filter (where f.id is not null),
           '[]'::jsonb)
  from public.profiles p
  left join public.fitness_attendance f
    on f.athlete_id = p.id
   and f.day >= date_trunc('month', p_month)::date
   and f.day < (date_trunc('month', p_month) + interval '1 month')::date
  where public.is_fitness_staff()
  group by p.id
  having count(f.id) > 0 or (p.role = 'athlete' and p.active)
  order by p.last_name, p.first_name
$$;

revoke execute on function public.fitness_month(date) from public, anon;
grant execute on function public.fitness_month(date) to authenticated;
