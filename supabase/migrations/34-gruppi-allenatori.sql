-- =====================================================================
-- Categorie di età e di classifica più adatti a ogni allenatore:
-- li sceglie e li legge solo l'admin. Né gli atleti né lo staff possono
-- leggerli, neanche l'allenatore stesso o chi ha dei permessi.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
create table if not exists public.coach_groups (
  coach_id        uuid primary key references public.profiles (id) on delete cascade,
  age_groups      text[] not null default '{}'
    check (age_groups <@ array['over18', 'u18', 'u16', 'u14', 'u12', 'u10']),
  ranking_groups  text[] not null default '{}'
    check (ranking_groups <@ array['atp-wta', 'itf', '2', '3', '4', 'nc']),
  updated_at      timestamptz not null default now()
);

alter table public.coach_groups enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'coach_groups' and policyname = 'gruppi allenatori: solo admin') then
    create policy "gruppi allenatori: solo admin" on public.coach_groups
      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
end;
$$;
revoke all on public.coach_groups from public, anon, authenticated;
grant select, insert, update on public.coach_groups to authenticated;

-- Sostituisce le scelte di un allenatore. Elenchi vuoti = nessuna preferenza.
-- Non è "security definer": valgono le regole della tabella qui sopra.
create or replace function public.set_coach_groups(p_coach uuid, p_ages text[], p_rankings text[])
returns void
language plpgsql set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può scegliere i gruppi degli allenatori';
  end if;
  if not exists (select 1 from public.profiles where id = p_coach and role in ('coach', 'admin')) then
    raise exception 'I gruppi si scelgono solo per gli allenatori';
  end if;
  insert into public.coach_groups (coach_id, age_groups, ranking_groups)
    values (p_coach, coalesce(p_ages, '{}'), coalesce(p_rankings, '{}'))
    on conflict (coach_id) do update
      set age_groups = excluded.age_groups, ranking_groups = excluded.ranking_groups, updated_at = now();
end;
$$;
revoke execute on function public.set_coach_groups(uuid, text[], text[]) from public, anon;
grant execute on function public.set_coach_groups(uuid, text[], text[]) to authenticated;

-- Fa vedere subito all'app la nuova tabella
notify pgrst, 'reload schema';
