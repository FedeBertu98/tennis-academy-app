-- =====================================================================
-- Comunicazioni: nuovo destinatario "Solo preparatori" (preparatori fisici).
-- Da eseguire PRIMA di mettere online la nuova versione dell'app: quella
-- vecchia continua a funzionare. Si può eseguire anche più di una volta.
-- Richiede le migration fino alla 20. Se si riesegue la 10, rieseguire poi questa.
-- =====================================================================
begin;

alter table public.announcements drop constraint if exists announcements_audience_check;
alter table public.announcements add constraint announcements_audience_check
  check (audience in ('all', 'athletes', 'coaches', 'trainers', 'users'));

drop policy if exists "comunicazioni: lettura" on public.announcements;
create policy "comunicazioni: lettura" on public.announcements
  for select to authenticated using (
    public.is_admin()
    or audience = 'all'
    or (audience = 'athletes' and public.my_role() = 'athlete')
    or (audience = 'coaches' and public.my_role() = 'coach')
    or (audience = 'trainers' and public.my_role()::text = 'trainer')
    or (audience = 'users' and auth.uid() = any (recipients))
  );

commit;
