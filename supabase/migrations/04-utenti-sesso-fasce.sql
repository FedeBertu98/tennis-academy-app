-- =====================================================================
-- Sesso nel profilo, gestione utenti da admin, fasce standard con durate
-- =====================================================================

-- Sesso (M/F): stessa classifica ma livello diverso
alter table public.profiles add column sex text check (sex in ('M', 'F'));
grant update (sex) on public.profiles to authenticated;

-- L'admin può modificare i dati di tutti (il ruolo resta gestito da set_user_role)
create policy "profili: modifica admin" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Il profilo prende anche il sesso dai dati di registrazione
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, sex)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    case when new.raw_user_meta_data ->> 'sex' in ('M', 'F') then new.raw_user_meta_data ->> 'sex' end
  );
  return new;
end;
$$;

-- Fasce standard con inizio e fine indipendenti
alter table public.settings
  add column standard_slots jsonb not null default
    '[{"start":"09:00","end":"11:00"},{"start":"11:00","end":"13:00"},
      {"start":"14:00","end":"15:30"},{"start":"15:30","end":"17:00"},
      {"start":"17:00","end":"18:30"},{"start":"18:30","end":"20:00"}]'::jsonb;
grant update (standard_slots) on public.settings to authenticated;
