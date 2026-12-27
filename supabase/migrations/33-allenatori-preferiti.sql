-- =====================================================================
-- Allenatori preferiti di ogni atleta: li sceglie e li legge solo l'admin.
-- Né l'atleta né lo staff possono leggerli, neanche chi ha dei permessi.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
create table if not exists public.preferred_coaches (
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  coach_id    uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (athlete_id, coach_id),
  check (athlete_id <> coach_id)
);
create index if not exists preferred_coaches_coach_idx on public.preferred_coaches (coach_id);

alter table public.preferred_coaches enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'preferred_coaches' and policyname = 'preferiti: solo admin') then
    create policy "preferiti: solo admin" on public.preferred_coaches
      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
end;
$$;
revoke all on public.preferred_coaches from public, anon, authenticated;
grant select, insert, delete on public.preferred_coaches to authenticated;

-- Sostituisce in un colpo solo tutti i preferiti di un atleta. Elenco vuoto = nessun preferito.
-- Non è "security definer": valgono le regole della tabella qui sopra.
create or replace function public.set_preferred_coaches(p_athlete uuid, p_coaches uuid[])
returns void
language plpgsql set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può scegliere gli allenatori preferiti';
  end if;
  if not exists (select 1 from public.profiles where id = p_athlete and role = 'athlete') then
    raise exception 'Gli allenatori preferiti si scelgono solo per gli atleti';
  end if;
  delete from public.preferred_coaches
    where athlete_id = p_athlete and not (coach_id = any (coalesce(p_coaches, '{}')));
  insert into public.preferred_coaches (athlete_id, coach_id)
    select p_athlete, p.id from public.profiles p
    where p.id = any (p_coaches) and p.role in ('coach', 'admin')
    on conflict do nothing;
end;
$$;
revoke execute on function public.set_preferred_coaches(uuid, uuid[]) from public, anon;
grant execute on function public.set_preferred_coaches(uuid, uuid[]) to authenticated;

-- Fa vedere subito all'app la nuova tabella
notify pgrst, 'reload schema';
