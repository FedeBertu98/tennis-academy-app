-- =====================================================================
-- Assenze dello staff per torneo: chi segna l'assenza dice se è per un torneo,
-- così quei giorni si contano a parte.
-- Si può eseguire anche più di una volta. Richiede la migration 17.
-- =====================================================================
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'coach_absences' and column_name = 'tournament') then
    alter table public.coach_absences add column tournament boolean not null default false;
    -- quelle già segnate: si riconoscono dal motivo (torneo, tornei). Solo la prima volta.
    update public.coach_absences set tournament = true where reason ~* '\mtorne[oi]\M';
  end if;
end;
$$;

-- Come nella migration 17, con in più p_tournament. Senza, vale "non per torneo".
drop function if exists public.declare_coach_absence(uuid, date, date, text[], text);
create or replace function public.declare_coach_absence(
  p_coach uuid, p_from date, p_to date, p_slots text[], p_reason text, p_tournament boolean default false)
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
    insert into public.coach_absences as x (coach_id, day, slot, reason, tournament)
    select p_coach, g::date, f.slot, left(trim(p_reason), 300), coalesce(p_tournament, false)
    from generate_series(p_from, p_to, interval '1 day') g,
         (values ('mattina'), ('pomeriggio')) as f(slot)
    where f.slot = any (p_slots)
      and g::date >= (now() at time zone 'Europe/Rome')::date
      and (public.is_admin() or now() < public.absence_close_for(g::date, f.slot))
    on conflict (coach_id, day, slot) do update set reason = excluded.reason, tournament = excluded.tournament
    returning x.day, x.slot;
  if not found then
    raise exception 'Non è più possibile segnare questa assenza dall''app: contatta lo staff.';
  end if;
end;
$$;
revoke execute on function public.declare_coach_absence(uuid, date, date, text[], text, boolean) from public, anon;
grant execute on function public.declare_coach_absence(uuid, date, date, text[], text, boolean) to authenticated;
