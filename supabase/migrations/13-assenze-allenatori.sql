-- =====================================================================
-- Assenze degli allenatori: un allenatore è disponibile salvo i giorni o le
-- mezze giornate in cui segna di non esserci. Il motivo è obbligatorio.
-- Si può eseguire anche più di una volta. Richiede la migration 12.
-- =====================================================================

create table if not exists public.coach_absences (
  id          bigint generated always as identity primary key,
  coach_id    uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  slot        text not null check (slot in ('mattina', 'pomeriggio')),
  reason      text not null check (trim(reason) <> '' and char_length(reason) <= 300),
  created_at  timestamptz not null default now(),
  unique (coach_id, day, slot)
);
create index if not exists coach_absences_day_idx on public.coach_absences (day);

-- Segna l'assenza per un periodo (al massimo un anno). L'allenatore segna solo la propria,
-- fino all'inizio dell'ultima fascia standard di quella mattina o pomeriggio; l'admin quella
-- di chiunque, per tutta la giornata. Restituisce le mezze giornate segnate: quelle di oggi
-- già passate vengono saltate.
create or replace function public.declare_coach_absence(
  p_coach uuid, p_from date, p_to date, p_slots text[], p_reason text)
returns table (day date, slot text)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.is_admin() or (public.is_staff() and p_coach = auth.uid())) then
    raise exception 'Puoi segnare solo le tue assenze.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_coach and p.role in ('coach', 'admin')) then
    raise exception 'Questa persona non è un allenatore.';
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

-- ---------------------------------------------------------------------
-- Sicurezza: ogni allenatore vede le proprie assenze, l'admin tutte (il motivo può essere
-- personale). Si scrive solo con la funzione; si possono togliere quelle da oggi in poi.
-- ---------------------------------------------------------------------
alter table public.coach_absences enable row level security;
drop policy if exists "assenze allenatori: lettura propria o admin" on public.coach_absences;
create policy "assenze allenatori: lettura propria o admin" on public.coach_absences
  for select to authenticated using (coach_id = auth.uid() or public.is_admin());
drop policy if exists "assenze allenatori: cancellazione" on public.coach_absences;
create policy "assenze allenatori: cancellazione" on public.coach_absences
  for delete to authenticated using (
    (coach_id = auth.uid() or public.is_admin())
    and day >= (now() at time zone 'Europe/Rome')::date
  );
revoke all on public.coach_absences from anon, authenticated;
grant select, delete on public.coach_absences to authenticated;

revoke execute on function public.declare_coach_absence(uuid, date, date, text[], text) from public, anon;
grant execute on function public.declare_coach_absence(uuid, date, date, text[], text) to authenticated;
