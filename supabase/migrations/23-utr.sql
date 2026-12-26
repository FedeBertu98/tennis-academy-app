-- =====================================================================
-- UTR (Universal Tennis Rating) nel profilo, accanto alla classifica
-- italiana e a quella internazionale. Facoltativo, da 1.00 a 16.50.
-- Da eseguire PRIMA di mettere online la nuova versione dell'app: quella
-- vecchia continua a funzionare. Si può eseguire anche più di una volta.
-- =====================================================================
alter table public.profiles
  add column if not exists utr numeric(4, 2) check (utr between 1 and 16.5);

grant select (utr), update (utr) on public.profiles to authenticated;

-- Fa vedere subito all'app la nuova colonna
notify pgrst, 'reload schema';
