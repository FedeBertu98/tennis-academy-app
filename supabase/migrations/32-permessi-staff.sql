-- =====================================================================
-- Permessi da admin per allenatori e preparatori fisici.
-- Un admin accende, persona per persona, solo le funzioni che vuole dare:
--   schedule       Disponibili e Orario, da oggi in avanti
--   announcements  inviare comunicazioni (e gestire solo le proprie)
--   absences       assenze di tutto lo staff
--   stats          statistiche
--   courts         campi, superfici e fasce standard
-- Utenti, ruoli, permessi e impostazioni generali restano agli admin.
-- Va eseguita prima della messa online. Si può eseguire più di una volta.
-- =====================================================================

alter table public.profiles
  add column if not exists permissions text[] not null default '{}'
    check (permissions <@ array['schedule', 'announcements', 'absences', 'stats', 'courts']);
-- Nessun grant ad authenticated: i propri permessi si leggono da full_profiles, che agli admin
-- mostra anche quelli degli altri, e si cambiano solo con set_staff_permissions.

-- true per gli admin, e per chi dello staff ha quel permesso
create or replace function public.has_permission(p text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles me
    where me.id = auth.uid()
      and (me.role = 'admin'
           or (me.role::text in ('coach', 'trainer') and me.active and p = any (me.permissions)))
  )
$$;

-- I giorni passati li può toccare solo un admin
create or replace function public.can_edit_schedule(d date)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin()
      or (public.has_permission('schedule') and d >= (now() at time zone 'Europe/Rome')::date)
$$;

create or replace function public.set_staff_permissions(p_user uuid, p_permissions text[])
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore può dare i permessi';
  end if;
  update public.profiles
    set permissions = array(select distinct x from unnest(p_permissions) x order by x)
    where id = p_user and role::text in ('coach', 'trainer');
  if not found then
    raise exception 'I permessi si danno solo ad allenatori e preparatori fisici';
  end if;
end;
$$;

-- Chi diventa atleta o admin perde i permessi: non devono tornare da soli se un giorno rientra nello staff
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
  update public.profiles
    set role = new_role, requested_role = null,
        permissions = case when new_role::text in ('coach', 'trainer') then permissions else '{}' end
    where id = target;
end;
$$;

-- Fasce standard: stanno in "settings" con le impostazioni generali, che restano agli admin.
-- Per questo si salvano da qui e non aprendo la tabella.
create or replace function public.save_slot_sets(p_sets jsonb, p_main jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_permission('courts') then
    raise exception 'Non hai il permesso di modificare le fasce standard';
  end if;
  update public.settings set slot_sets = p_sets, standard_slots = p_main where id = 1;
end;
$$;

-- Chi manca nello staff in un giorno, per comporre l'orario. Il motivo lo legge solo chi gestisce le assenze.
create or replace function public.staff_absences(d date)
returns table (coach_id uuid, day date, slot text, reason text)
language sql stable security definer set search_path = public
as $$
  select a.coach_id, a.day, a.slot,
         case when public.has_permission('absences') or a.coach_id = auth.uid() then a.reason end
  from public.coach_absences a
  where a.day = d and (public.has_permission('schedule') or public.has_permission('absences'))
$$;

revoke execute on function
  public.has_permission(text), public.can_edit_schedule(date), public.set_staff_permissions(uuid, text[]),
  public.save_slot_sets(jsonb, jsonb), public.staff_absences(date)
from public, anon;
grant execute on function
  public.has_permission(text), public.can_edit_schedule(date), public.set_staff_permissions(uuid, text[]),
  public.save_slot_sets(jsonb, jsonb), public.staff_absences(date)
to authenticated;

-- ---------------------------------------------------------------------
-- Funzioni che erano solo per gli admin: cambia soltanto il controllo su chi le chiama.
-- Si parte dalla versione che c'è nel database, così il resto non si tocca.
-- Chi in futuro le riscrive deve usare has_permission / can_edit_schedule, non is_admin.
-- ---------------------------------------------------------------------
do $$
declare
  f record;
  def text;
begin
  for f in
    select * from (values
      ('public.publish_day(date)',                               'public.can_edit_schedule(d)'),
      ('public.unpublish_day(date)',                             'public.can_edit_schedule(d)'),
      ('public.set_sessions_cancelled(date,bigint[],boolean,text)', 'public.can_edit_schedule(d)'),
      ('public.push_targets(date)',                              'public.has_permission(''schedule'')'),
      ('public.decide_late_request(bigint,boolean)',             'public.has_permission(''schedule'')'),
      ('public.decide_change_request(bigint,boolean)',           'public.has_permission(''schedule'')'),
      ('public.declare_coach_absence(uuid,date,date,text[],text,boolean)', 'public.has_permission(''absences'')'),
      ('public.attendance_stats(date,date)',                     'public.has_permission(''stats'')'),
      ('public.athlete_attendance(uuid,date,date)',              'public.has_permission(''stats'')')
    ) as x(signature, new_check)
  loop
    def := pg_get_functiondef(f.signature::regprocedure);
    if position(f.new_check in def) > 0 then continue; end if;
    if position('public.is_admin()' in def) = 0 then
      raise exception 'Controllo non trovato in %', f.signature;
    end if;
    execute replace(def, 'public.is_admin()', f.new_check);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Regole in più, accanto a quelle che ci sono già per gli admin e per gli altri.
-- I contatti (email, telefono, data di nascita) restano leggibili solo dagli admin.
-- ---------------------------------------------------------------------
drop policy if exists "permessi: lettura profili" on public.profiles;
create policy "permessi: lettura profili" on public.profiles
  for select to authenticated using (
    (select public.has_permission('schedule') or public.has_permission('announcements')
         or public.has_permission('absences') or public.has_permission('stats'))
  );

-- Orario e disponibili
drop policy if exists "permessi: lettura presenze" on public.availability;
create policy "permessi: lettura presenze" on public.availability
  for select to authenticated using ((select public.has_permission('schedule') or public.has_permission('stats')));
drop policy if exists "permessi: inserimento presenze" on public.availability;
create policy "permessi: inserimento presenze" on public.availability
  for insert to authenticated with check (public.can_edit_schedule(day));
drop policy if exists "permessi: modifica presenze" on public.availability;
create policy "permessi: modifica presenze" on public.availability
  for update to authenticated using (public.can_edit_schedule(day)) with check (public.can_edit_schedule(day));
drop policy if exists "permessi: cancellazione presenze" on public.availability;
create policy "permessi: cancellazione presenze" on public.availability
  for delete to authenticated using (public.can_edit_schedule(day));

drop policy if exists "permessi: lettura assenze" on public.absences;
create policy "permessi: lettura assenze" on public.absences
  for select to authenticated using ((select public.has_permission('schedule') or public.has_permission('stats')));
drop policy if exists "permessi: lettura richieste" on public.late_requests;
create policy "permessi: lettura richieste" on public.late_requests
  for select to authenticated using ((select public.has_permission('schedule')));
drop policy if exists "permessi: lettura cambi" on public.change_requests;
create policy "permessi: lettura cambi" on public.change_requests
  for select to authenticated using ((select public.has_permission('schedule')));

drop policy if exists "permessi: inserimento giornate" on public.training_days;
create policy "permessi: inserimento giornate" on public.training_days
  for insert to authenticated with check (public.can_edit_schedule(day));
drop policy if exists "permessi: modifica giornate" on public.training_days;
create policy "permessi: modifica giornate" on public.training_days
  for update to authenticated using (public.can_edit_schedule(day)) with check (public.can_edit_schedule(day));

drop policy if exists "permessi: lettura sessioni" on public.sessions;
create policy "permessi: lettura sessioni" on public.sessions
  for select to authenticated using ((select public.has_permission('schedule')));
drop policy if exists "permessi: inserimento sessioni" on public.sessions;
create policy "permessi: inserimento sessioni" on public.sessions
  for insert to authenticated with check (public.can_edit_schedule(day));
drop policy if exists "permessi: modifica sessioni" on public.sessions;
create policy "permessi: modifica sessioni" on public.sessions
  for update to authenticated using (public.can_edit_schedule(day)) with check (public.can_edit_schedule(day));
drop policy if exists "permessi: cancellazione sessioni" on public.sessions;
create policy "permessi: cancellazione sessioni" on public.sessions
  for delete to authenticated using (public.can_edit_schedule(day));

drop policy if exists "permessi: lettura ospiti" on public.guests;
create policy "permessi: lettura ospiti" on public.guests
  for select to authenticated using ((select public.has_permission('schedule')));
drop policy if exists "permessi: inserimento ospiti" on public.guests;
create policy "permessi: inserimento ospiti" on public.guests
  for insert to authenticated with check (public.can_edit_schedule(day));
drop policy if exists "permessi: cancellazione ospiti" on public.guests;
create policy "permessi: cancellazione ospiti" on public.guests
  for delete to authenticated using (public.can_edit_schedule(day));

-- Chi c'è in ogni sessione: si legge sempre, si cambia solo da oggi in avanti
do $$
declare t text;
begin
  foreach t in array array['session_athletes', 'session_coaches', 'session_guests'] loop
    execute format('drop policy if exists "permessi: lettura" on public.%I', t);
    execute format('create policy "permessi: lettura" on public.%I for select to authenticated
                      using ((select public.has_permission(''schedule'')))', t);
    execute format('drop policy if exists "permessi: inserimento" on public.%I', t);
    execute format('create policy "permessi: inserimento" on public.%I for insert to authenticated
                      with check (exists (select 1 from public.sessions s where s.id = session_id and public.can_edit_schedule(s.day)))', t);
    execute format('drop policy if exists "permessi: modifica" on public.%I', t);
    execute format('create policy "permessi: modifica" on public.%I for update to authenticated
                      using (exists (select 1 from public.sessions s where s.id = session_id and public.can_edit_schedule(s.day)))
                      with check (exists (select 1 from public.sessions s where s.id = session_id and public.can_edit_schedule(s.day)))', t);
    execute format('drop policy if exists "permessi: cancellazione" on public.%I', t);
    execute format('create policy "permessi: cancellazione" on public.%I for delete to authenticated
                      using (exists (select 1 from public.sessions s where s.id = session_id and public.can_edit_schedule(s.day)))', t);
  end loop;
end $$;

-- Comunicazioni: ognuno gestisce solo le proprie, quelle degli altri le legge se è tra i destinatari
drop policy if exists "permessi: lettura proprie comunicazioni" on public.announcements;
create policy "permessi: lettura proprie comunicazioni" on public.announcements
  for select to authenticated using (created_by = auth.uid() and (select public.has_permission('announcements')));
drop policy if exists "permessi: inserimento comunicazioni" on public.announcements;
create policy "permessi: inserimento comunicazioni" on public.announcements
  for insert to authenticated with check (created_by = auth.uid() and (select public.has_permission('announcements')));
drop policy if exists "permessi: modifica proprie comunicazioni" on public.announcements;
create policy "permessi: modifica proprie comunicazioni" on public.announcements
  for update to authenticated
  using (created_by = auth.uid() and (select public.has_permission('announcements')))
  with check (created_by = auth.uid() and (select public.has_permission('announcements')));
drop policy if exists "permessi: cancellazione proprie comunicazioni" on public.announcements;
create policy "permessi: cancellazione proprie comunicazioni" on public.announcements
  for delete to authenticated using (created_by = auth.uid() and (select public.has_permission('announcements')));

drop policy if exists "permessi: lettura propri allegati" on storage.objects;
create policy "permessi: lettura propri allegati" on storage.objects
  for select to authenticated using (
    bucket_id = 'comunicazioni' and owner_id = (select auth.uid())::text and (select public.has_permission('announcements')));
drop policy if exists "permessi: caricamento allegati" on storage.objects;
create policy "permessi: caricamento allegati" on storage.objects
  for insert to authenticated with check (bucket_id = 'comunicazioni' and (select public.has_permission('announcements')));
drop policy if exists "permessi: cancellazione propri allegati" on storage.objects;
create policy "permessi: cancellazione propri allegati" on storage.objects
  for delete to authenticated using (
    bucket_id = 'comunicazioni' and owner_id = (select auth.uid())::text and (select public.has_permission('announcements')));

-- Assenze dello staff
drop policy if exists "permessi: lettura assenze staff" on public.coach_absences;
create policy "permessi: lettura assenze staff" on public.coach_absences
  for select to authenticated using ((select public.has_permission('absences')));
drop policy if exists "permessi: cancellazione assenze staff" on public.coach_absences;
create policy "permessi: cancellazione assenze staff" on public.coach_absences
  for delete to authenticated using (
    (select public.has_permission('absences')) and day >= (now() at time zone 'Europe/Rome')::date);

-- Campi e superfici
drop policy if exists "permessi: gestione campi" on public.courts;
create policy "permessi: gestione campi" on public.courts
  for all to authenticated using ((select public.has_permission('courts'))) with check ((select public.has_permission('courts')));
drop policy if exists "permessi: gestione superfici" on public.surfaces;
create policy "permessi: gestione superfici" on public.surfaces
  for all to authenticated using ((select public.has_permission('courts'))) with check ((select public.has_permission('courts')));

-- Fa vedere subito all'app le nuove funzioni
notify pgrst, 'reload schema';
