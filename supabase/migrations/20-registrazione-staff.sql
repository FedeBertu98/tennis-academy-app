-- =====================================================================
-- Registrazione di allenatori e preparatori fisici: chi si registra può
-- chiedere uno di questi ruoli e resta in attesa finché un admin non approva.
-- Da eseguire PRIMA di mettere online la nuova versione dell'app: quella
-- vecchia continua a funzionare. Si può eseguire anche più di una volta.
-- Richiede le migration fino alla 19.
-- =====================================================================

-- Il nuovo ruolo si può usare solo dopo la fine di questo script: per questo sotto
-- viene confrontato come testo.
alter type public.user_role add value if not exists 'pending';

-- Ruolo chiesto da chi è in attesa; vuoto per tutti gli altri
alter table public.profiles
  add column if not exists requested_role text check (requested_role in ('coach', 'trainer'));
grant select (requested_role) on public.profiles to authenticated;

-- Il ruolo chiesto arriva dai dati di registrazione, che scrive l'utente: per questo
-- mette solo in attesa e non assegna mai un ruolo dello staff.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  wanted text := new.raw_user_meta_data ->> 'requested_role';
begin
  if wanted is null or wanted not in ('coach', 'trainer') then
    wanted := null;
  end if;
  insert into public.profiles (id, email, first_name, last_name, sex, role, requested_role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    case when new.raw_user_meta_data ->> 'sex' in ('M', 'F') then new.raw_user_meta_data ->> 'sex' end,
    (case when wanted is null then 'athlete' else 'pending' end)::public.user_role,
    wanted
  );
  return new;
end;
$$;

-- Assegnare un ruolo chiude anche la richiesta
create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può cambiare i ruoli';
  end if;
  if target = auth.uid() and new_role <> 'admin' then
    raise exception 'Non puoi togliere a te stesso il ruolo di amministratore';
  end if;
  if new_role::text = 'pending' then
    raise exception 'Ruolo non valido.';
  end if;
  update public.profiles set role = new_role, requested_role = null where id = target;
end;
$$;

-- ---------------------------------------------------------------------
-- Sicurezza: chi è in attesa non legge orari e comunicazioni e non segna presenze
-- ---------------------------------------------------------------------
drop policy if exists "in attesa: niente comunicazioni" on public.announcements;
create policy "in attesa: niente comunicazioni" on public.announcements
  as restrictive for all to authenticated using ((select public.my_role()::text) is distinct from 'pending');
drop policy if exists "in attesa: niente orari" on public.training_days;
create policy "in attesa: niente orari" on public.training_days
  as restrictive for all to authenticated using ((select public.my_role()::text) is distinct from 'pending');
drop policy if exists "in attesa: niente presenze" on public.availability;
create policy "in attesa: niente presenze" on public.availability
  as restrictive for all to authenticated using ((select public.my_role()::text) is distinct from 'pending');
drop policy if exists "in attesa: niente richieste" on public.late_requests;
create policy "in attesa: niente richieste" on public.late_requests
  as restrictive for all to authenticated using ((select public.my_role()::text) is distinct from 'pending');

-- Fa vedere subito all'app la nuova colonna
notify pgrst, 'reload schema';
