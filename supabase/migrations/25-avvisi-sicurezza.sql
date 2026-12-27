-- =====================================================================
-- Avvisi di sicurezza di Supabase (Security Advisor)
-- 1. Le funzioni interne non si possono più chiamare senza aver fatto
--    l'accesso. Per chi è entrato nell'app non cambia nulla.
-- 2. touch_updated_at usa uno schema fisso.
-- 3. pg_net (chiamate del promemoria automatico) esce dallo schema public.
-- Si può eseguire anche più di una volta, prima o dopo la messa online.
--
-- Restano segnalate, ed è voluto, le funzioni SECURITY DEFINER eseguibili da
-- chi ha fatto l'accesso: le usano l'app e le regole RLS, e ognuna controlla
-- da sola chi la chiama oppure restituisce solo scadenze e fasce.
-- =====================================================================

-- 1. "public" comprende anche chi non ha fatto l'accesso (anon)
revoke execute on function
  public.my_role(), public.is_admin(), public.is_staff(),
  public.day_slots(date), public.deadline_for(date), public.deadlines(date, date),
  public.publish_day(date), public.unpublish_day(date),
  public.set_user_role(uuid, public.user_role),
  public.save_push_subscription(text, text, text)
from public, anon;

grant execute on function
  public.my_role(), public.is_admin(), public.is_staff(),
  public.day_slots(date), public.deadline_for(date), public.deadlines(date, date),
  public.publish_day(date), public.unpublish_day(date),
  public.set_user_role(uuid, public.user_role),
  public.save_push_subscription(text, text, text)
to authenticated;

-- Il promemoria automatico le chiama con la chiave segreta
grant execute on function
  public.day_slots(date), public.deadline_for(date), public.deadlines(date, date)
to service_role;

-- Funzioni dei trigger: le esegue solo il database
revoke execute on function public.handle_new_user(), public.touch_updated_at() from public, anon, authenticated;

-- 2.
alter function public.touch_updated_at() set search_path = public;

-- 3. pg_net non si può spostare: va tolta e rimessa. Le sue funzioni restano
--    nello schema "net", quindi il lavoro pianificato continua a funzionare.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_net' and extnamespace = 'public'::regnamespace) then
    drop extension pg_net;
    create extension pg_net with schema extensions;
  end if;
end $$;

-- Fa vedere subito all'app i nuovi permessi
notify pgrst, 'reload schema';
