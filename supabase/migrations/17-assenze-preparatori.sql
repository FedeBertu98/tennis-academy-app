-- =====================================================================
-- Assenze dei preparatori fisici: le segnano come gli allenatori, con le
-- stesse regole e nella stessa tabella (coach_absences).
-- Si può eseguire anche più di una volta. Richiede le migration 13 e 14.
-- =====================================================================

-- Segna l'assenza per un periodo (al massimo un anno). Allenatori e preparatori segnano solo
-- la propria, fino all'inizio dell'ultima fascia standard di quella mattina o pomeriggio;
-- l'admin quella di chiunque nello staff, per tutta la giornata. Restituisce le mezze giornate
-- segnate: quelle di oggi già passate vengono saltate.
create or replace function public.declare_coach_absence(
  p_coach uuid, p_from date, p_to date, p_slots text[], p_reason text)
returns table (day date, slot text)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.is_admin() or (p_coach = auth.uid() and public.my_role()::text in ('coach', 'trainer'))) then
    raise exception 'Puoi segnare solo le tue assenze.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_coach and p.role::text in ('coach', 'trainer', 'admin')) then
    raise exception 'Questa persona non fa parte dello staff.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Scrivi il motivo.';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 365 then
    raise exception 'Il periodo non è valido.';
  end if;

  return query
    insert into public.coach_absences as x (coach_id, day, slot, reason)
    select p_coach, g::date, f.slot, left(trim(p_reason), 300)
    from generate_series(p_from, p_to, interval '1 day') g,
         (values ('mattina'), ('pomeriggio')) as f(slot)
    where f.slot = any (p_slots)
      and g::date >= (now() at time zone 'Europe/Rome')::date
      and (public.is_admin() or now() < public.absence_close_for(g::date, f.slot))
    on conflict (coach_id, day, slot) do update set reason = excluded.reason
    returning x.day, x.slot;
  if not found then
    raise exception 'Non è più possibile segnare questa assenza dall''app: contatta lo staff.';
  end if;
end;
$$;
