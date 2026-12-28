-- =====================================================================
-- Periodo del contratto di allenamento di ogni atleta.
-- Lo inserisce solo l'admin; l'atleta legge solo il proprio; allenatori e
-- preparatori non lo vedono, neanche con dei permessi.
-- Un contratto scaduto non blocca nulla: serve solo per gli avvisi.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
create table if not exists public.contracts (
  athlete_id     uuid primary key references public.profiles (id) on delete cascade,
  starts_on      date not null,
  ends_on        date not null,   -- ultimo giorno valido
  -- ultimo preavviso ricevuto dall'atleta, in giorni prima della fine (30 o 7); null = nessuno
  notified_days  int,
  updated_at     timestamptz not null default now(),
  check (starts_on <= ends_on)
);

alter table public.contracts enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'contracts' and policyname = 'contratti: gestione admin') then
    create policy "contratti: gestione admin" on public.contracts
      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'contracts' and policyname = 'contratti: lettura proprio') then
    create policy "contratti: lettura proprio" on public.contracts
      for select to authenticated using (athlete_id = (select auth.uid()));
  end if;
end;
$$;
revoke all on public.contracts from public, anon, authenticated;
grant select, insert, update, delete on public.contracts to authenticated;
-- per il servizio che manda i preavvisi (chiave segreta, lato server)
grant select, update on public.contracts to service_role;

-- Salva il periodo di un atleta; senza date toglie il contratto.
-- Se cambia la fine, i preavvisi ripartono da capo.
-- Non è "security definer": valgono le regole della tabella qui sopra.
create or replace function public.set_contract(p_athlete uuid, p_from date, p_to date)
returns void
language plpgsql set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può gestire i contratti';
  end if;
  if p_from is null and p_to is null then
    delete from public.contracts where athlete_id = p_athlete;
    return;
  end if;
  if not exists (select 1 from public.profiles where id = p_athlete and role = 'athlete') then
    raise exception 'Il contratto si inserisce solo per gli atleti';
  end if;
  insert into public.contracts as c (athlete_id, starts_on, ends_on)
    values (p_athlete, p_from, p_to)
    on conflict (athlete_id) do update
      set starts_on = excluded.starts_on,
          ends_on = excluded.ends_on,
          notified_days = case when c.ends_on = excluded.ends_on then c.notified_days end,
          updated_at = now();
end;
$$;
revoke execute on function public.set_contract(uuid, date, date) from public, anon;
grant execute on function public.set_contract(uuid, date, date) to authenticated;

-- Fa vedere subito all'app la nuova tabella
notify pgrst, 'reload schema';
