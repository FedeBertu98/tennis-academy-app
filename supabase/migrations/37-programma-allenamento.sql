-- =====================================================================
-- Programma di allenamento settimanale: lo scrive solo l'admin, lo legge
-- tutto lo staff (allenatori e preparatori). Gli atleti non lo vedono.
-- Una riga per settimana; oggi il programma è unico per tutta l'academy.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
create table if not exists public.training_programs (
  id          bigint generated always as identity primary key,
  week        date not null unique check (extract(isodow from week) = 1),  -- il lunedì
  goal        text not null default '' check (length(goal) <= 1000),
  -- testo per giorno (1 = lunedì … 7 = domenica) e fascia: {"1": {"mattina": "…", "pomeriggio": "…"}}
  days        jsonb not null default '{}' check (jsonb_typeof(days) = 'object'),
  updated_at  timestamptz not null default now()
);

create or replace trigger training_programs_touch before update on public.training_programs
  for each row execute function public.touch_updated_at();

alter table public.training_programs enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'training_programs' and policyname = 'programma: lettura staff') then
    create policy "programma: lettura staff" on public.training_programs
      for select to authenticated using ((select public.my_role()) in ('admin', 'coach', 'trainer'));
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'training_programs' and policyname = 'programma: gestione admin') then
    create policy "programma: gestione admin" on public.training_programs
      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
end;
$$;
revoke all on public.training_programs from public, anon, authenticated;
grant select, insert, update, delete on public.training_programs to authenticated;

-- Fa vedere subito all'app la nuova tabella
notify pgrst, 'reload schema';
