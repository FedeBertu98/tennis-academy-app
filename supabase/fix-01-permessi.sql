-- ---------------------------------------------------------------------
-- Permessi espliciti per l'app (i nuovi progetti Supabase non li danno più
-- in automatico alle tabelle create via SQL). La sicurezza riga per riga
-- resta garantita dalle regole RLS sopra.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.profiles to authenticated;
grant update (first_name, last_name, phone, birth_date, ranking_type, ranking_value)
  on public.profiles to authenticated;

grant select, insert, delete on public.availability to authenticated;
grant update (surface, time_pref, time_from, time_to, note)
  on public.availability to authenticated;

grant select on public.settings to authenticated;
grant update (deadline_time, days_before) on public.settings to authenticated;

grant select, insert, update, delete on public.training_days to authenticated;

grant execute on function
  public.my_role(), public.is_admin(), public.is_staff(),
  public.deadline_for(date), public.deadlines(date, date),
  public.set_user_role(uuid, public.user_role)
  to authenticated;
