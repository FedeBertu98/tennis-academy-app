-- =====================================================================
-- Promemoria automatico prima della scadenza delle presenze
-- =====================================================================

-- Quanti minuti prima della scadenza inviare il promemoria (null = disattivato)
alter table public.settings
  add column reminder_minutes      int check (reminder_minutes between 5 and 2880),
  add column reminder_only_missing boolean not null default true;
grant update (reminder_minutes, reminder_only_missing) on public.settings to authenticated;

-- Registro dei promemoria inviati (uno per giornata)
create table public.reminder_log (
  day      date primary key,
  sent_at  timestamptz not null default now(),
  sent     int not null default 0
);
alter table public.reminder_log enable row level security;
create policy "promemoria: lettura admin" on public.reminder_log
  for select to authenticated using (public.is_admin());
grant select on public.reminder_log to authenticated;

-- Permessi per il servizio che invia i promemoria (chiave segreta, lato server)
grant usage on schema public to service_role;
grant select on public.settings, public.profiles, public.availability, public.training_days to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select, insert, update on public.reminder_log to service_role;
grant execute on function public.deadline_for(date), public.day_slots(date), public.deadlines(date, date) to service_role;
