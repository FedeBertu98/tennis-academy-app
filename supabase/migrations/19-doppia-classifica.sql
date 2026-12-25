-- =====================================================================
-- Doppia classifica: ogni giocatore può avere sia quella italiana (FITP)
-- sia quella internazionale, invece di una sola delle due.
-- Da eseguire PRIMA di mettere online la nuova versione dell'app: quella
-- vecchia continua a funzionare. Si può eseguire anche più di una volta.
-- =====================================================================
do $$
begin
  -- Le classifiche già inserite si copiano solo la prima volta: rieseguendo
  -- il file non tornano quelle modificate o tolte nel frattempo.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'ranking_fitp'
  ) then
    alter table public.profiles
      add column ranking_fitp text,  -- es. "2.4"; vuota = non classificato
      add column ranking_int  text;  -- es. "ATP 350"; vuota = nessuna
    update public.profiles set
      ranking_fitp = case when ranking_type = 'fitp' then nullif(trim(ranking_value), '') end,
      ranking_int  = case when ranking_type = 'internazionale' then nullif(trim(ranking_value), '') end
    where ranking_type <> 'nc';
  end if;
end;
$$;

-- Le vecchie colonne ranking_type e ranking_value restano, ma l'app non le usa più.
comment on column public.profiles.ranking_type is 'Non più usata: vedi ranking_fitp e ranking_int (migration 19)';
comment on column public.profiles.ranking_value is 'Non più usata: vedi ranking_fitp e ranking_int (migration 19)';

grant select (ranking_fitp, ranking_int), update (ranking_fitp, ranking_int)
  on public.profiles to authenticated;

-- Fa vedere subito all'app le nuove colonne
notify pgrst, 'reload schema';
