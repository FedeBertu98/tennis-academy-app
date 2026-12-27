-- =====================================================================
-- Numero minimo e massimo di atleti per campo, deciso dall'admin
-- Vuoto = nessun limite. Sono indicativi: l'app avvisa in Orario, ma non
-- impedisce di assegnare atleti o di pubblicare.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
alter table public.courts
  add column if not exists min_athletes smallint,
  add column if not exists max_athletes smallint;

alter table public.courts drop constraint if exists courts_athletes_check;
alter table public.courts add constraint courts_athletes_check check (
  (min_athletes is null or min_athletes between 1 and 50)
  and (max_athletes is null or max_athletes between 1 and 50)
  and (min_athletes is null or max_athletes is null or min_athletes <= max_athletes)
);

-- Fa vedere subito all'app le nuove colonne
notify pgrst, 'reload schema';
