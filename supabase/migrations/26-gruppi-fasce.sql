-- =====================================================================
-- Più gruppi di fasce standard, ognuno con un nome scelto dall'admin
-- slot_sets: [{"id": "...", "name": "Estate", "slots": [{"start", "end"}]}]
-- Il primo è il principale: l'app ne copia gli orari in standard_slots, da
-- cui dipendono i termini di richieste in ritardo e assenze.
-- Finché è vuoto vale standard_slots, come prima.
-- Si può eseguire anche più di una volta, prima della messa online.
-- =====================================================================
alter table public.settings
  add column if not exists slot_sets jsonb not null default '[]'::jsonb
    check (jsonb_typeof(slot_sets) = 'array');
grant update (slot_sets) on public.settings to authenticated;

-- Fa vedere subito all'app la nuova colonna
notify pgrst, 'reload schema';
