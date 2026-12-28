-- =====================================================================
-- Programma di allenamento per gruppi: l'admin crea i gruppi che vuole e
-- ognuno ha il suo programma settimanale. I programmi già scritti restano
-- come programma generale (senza gruppo).
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
create table if not exists public.program_groups (
  id          bigint generated always as identity primary key,
  name        text not null check (name = btrim(name) and length(name) between 1 and 40),
  created_at  timestamptz not null default now()
);
create unique index if not exists program_groups_name on public.program_groups (lower(name));

alter table public.program_groups enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'program_groups' and policyname = 'gruppi programma: lettura staff') then
    create policy "gruppi programma: lettura staff" on public.program_groups
      for select to authenticated using ((select public.my_role()) in ('admin', 'coach', 'trainer'));
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'program_groups' and policyname = 'gruppi programma: gestione admin') then
    create policy "gruppi programma: gestione admin" on public.program_groups
      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
end;
$$;
revoke all on public.program_groups from public, anon, authenticated;
grant select, insert, update, delete on public.program_groups to authenticated;

-- null = programma generale; eliminando un gruppo spariscono anche i suoi programmi
alter table public.training_programs
  add column if not exists group_id bigint references public.program_groups (id) on delete cascade;

-- un programma per settimana e per gruppo, invece di uno solo per settimana
create unique index if not exists training_programs_week_group
  on public.training_programs (week, group_id) nulls not distinct;
alter table public.training_programs drop constraint if exists training_programs_week_key;
create index if not exists training_programs_group on public.training_programs (group_id);

-- Fa vedere subito all'app le novità
notify pgrst, 'reload schema';
