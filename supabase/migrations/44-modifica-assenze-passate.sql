-- =====================================================================
-- Assenze passate dello staff: l'admin può correggerle, toglierle o
-- aggiungere quelle dimenticate.
-- Solo gli admin: chi ha il permesso "Assenze di tutto lo staff" le vede soltanto.
-- Si può eseguire anche più di una volta. Richiede la migration 30.
-- =====================================================================

-- Sostituisce un periodo passato (giorni di fila con le stesse fasce, motivo e tipo) con quello
-- corretto, tutto insieme: se qualcosa non va resta com'era. Senza nuove fasce lo toglie e basta.
-- Il periodo nuovo deve finire prima di oggi: da oggi in poi vale declare_coach_absence.
create or replace function public.edit_past_absence(
  p_coach uuid, p_old_from date, p_old_to date, p_old_slots text[], p_old_reason text, p_old_tournament boolean,
  p_from date default null, p_to date default null, p_slots text[] default '{}',
  p_reason text default null, p_tournament boolean default false)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Rome')::date;
  removed int;
  remove_only boolean := coalesce(cardinality(p_slots), 0) = 0;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Solo un amministratore può modificare le assenze passate.';
  end if;
  if p_old_from is null or p_old_to is null or p_old_to < p_old_from or p_old_to >= today then
    raise exception 'Il periodo non è valido.';
  end if;
  if not remove_only then
    if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 365
       or not p_slots <@ array['mattina', 'pomeriggio'] then
      raise exception 'Il periodo non è valido.';
    end if;
    if p_to >= today then
      raise exception 'Qui puoi indicare solo giorni passati.';
    end if;
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'Scrivi il motivo.';
    end if;
  end if;

  delete from public.coach_absences a
  where a.coach_id = p_coach and a.day between p_old_from and p_old_to and a.slot = any (p_old_slots)
    and a.reason = p_old_reason and a.tournament = p_old_tournament;
  get diagnostics removed = row_count;
  -- nel frattempo qualcun altro l'ha cambiata
  if removed = 0 or removed <> (p_old_to - p_old_from + 1) * cardinality(p_old_slots) then
    raise exception 'Questa assenza è cambiata nel frattempo: ricarica la pagina.';
  end if;
  if remove_only then return; end if;

  if exists (select 1 from public.coach_absences a
             where a.coach_id = p_coach and a.day between p_from and p_to and a.slot = any (p_slots)) then
    raise exception 'In quei giorni c''è già un''altra assenza: modifica o togli prima quella.';
  end if;
  insert into public.coach_absences (coach_id, day, slot, reason, tournament)
  select p_coach, g::date, f.slot, left(trim(p_reason), 300), coalesce(p_tournament, false)
  from generate_series(p_from, p_to, interval '1 day') g,
       (values ('mattina'), ('pomeriggio')) as f(slot)
  where f.slot = any (p_slots);
end;
$$;
revoke execute on function public.edit_past_absence(uuid, date, date, text[], text, boolean, date, date, text[], text, boolean) from public, anon;
grant execute on function public.edit_past_absence(uuid, date, date, text[], text, boolean, date, date, text[], text, boolean) to authenticated;

-- Segna un'assenza che comincia prima di oggi, anche se continua da oggi in poi. Solo admin.
-- Nei giorni passati non sostituisce assenze già segnate: in quel caso non salva nulla.
-- Da oggi in poi vale declare_coach_absence. Restituisce le mezze giornate segnate.
create or replace function public.add_past_absence(
  p_coach uuid, p_from date, p_to date, p_slots text[], p_reason text, p_tournament boolean default false)
returns table (day date, slot text)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare
  today date := (now() at time zone 'Europe/Rome')::date;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Solo un amministratore può modificare le assenze passate.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_coach and p.role::text in ('coach', 'trainer', 'admin')) then
    raise exception 'Questa persona non fa parte dello staff.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Scrivi il motivo.';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 365 or p_from >= today
     or coalesce(cardinality(p_slots), 0) = 0 or not p_slots <@ array['mattina', 'pomeriggio'] then
    raise exception 'Il periodo non è valido.';
  end if;
  if exists (select 1 from public.coach_absences a
             where a.coach_id = p_coach and a.day between p_from and least(p_to, today - 1) and a.slot = any (p_slots)) then
    raise exception 'In quei giorni c''è già un''altra assenza: modifica o togli prima quella.';
  end if;

  return query
    insert into public.coach_absences as x (coach_id, day, slot, reason, tournament)
    select p_coach, g::date, f.slot, left(trim(p_reason), 300), coalesce(p_tournament, false)
    from generate_series(p_from, least(p_to, today - 1), interval '1 day') g,
         (values ('mattina'), ('pomeriggio')) as f(slot)
    where f.slot = any (p_slots)
    returning x.day, x.slot;
  if p_to >= today then
    return query select d.day, d.slot
      from public.declare_coach_absence(p_coach, today, p_to, p_slots, p_reason, p_tournament) d;
  end if;
end;
$$;
revoke execute on function public.add_past_absence(uuid, date, date, text[], text, boolean) from public, anon;
grant execute on function public.add_past_absence(uuid, date, date, text[], text, boolean) to authenticated;
