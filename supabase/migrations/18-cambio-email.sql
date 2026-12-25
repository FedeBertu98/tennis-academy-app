-- =====================================================================
-- Cambio email: quando cambia l'email di accesso (confermata dall'utente
-- o impostata da un admin) si aggiorna anche quella del profilo.
-- Si può eseguire anche più di una volta e prima di mettere online l'app.
-- =====================================================================
create or replace function public.sync_profile_email()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
revoke execute on function public.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

-- Allinea eventuali email già diverse
update public.profiles p set email = u.email
from auth.users u
where u.id = p.id and p.email is distinct from u.email;
