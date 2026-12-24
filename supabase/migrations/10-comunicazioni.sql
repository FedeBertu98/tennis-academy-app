-- =====================================================================
-- Comunicazioni: avvisi dell'admin a tutti gli utenti, con allegati
-- =====================================================================

create table public.announcements (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(title) between 1 and 150),
  body        text not null default '' check (char_length(body) <= 10000),
  -- elenco di { path, name, size, type }: i file stanno nell'archivio "comunicazioni"
  attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array'),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index announcements_created_idx on public.announcements (created_at desc);

-- Fino a quando ciascuno ha letto: serve per il numero di comunicazioni nuove nel menu.
-- Chi si iscrive dopo parte da zero, senza le comunicazioni vecchie segnate come nuove.
alter table public.profiles add column announcements_seen_at timestamptz not null default now();
grant update (announcements_seen_at) on public.profiles to authenticated;

-- Quante comunicazioni non ha ancora visto chi chiama (escluse quelle scritte da lui)
create or replace function public.unread_announcements()
returns int
language sql stable security definer set search_path = public
as $$
  select count(*)::int
  from public.announcements a join public.profiles p on p.id = auth.uid()
  where a.created_at > p.announcements_seen_at and a.created_by is distinct from p.id
$$;

-- ---------------------------------------------------------------------
-- Sicurezza: leggono tutti gli utenti, scrive solo l'admin
-- ---------------------------------------------------------------------
alter table public.announcements enable row level security;

create policy "comunicazioni: lettura" on public.announcements
  for select to authenticated using (true);
create policy "comunicazioni: inserimento admin" on public.announcements
  for insert to authenticated with check (public.is_admin() and created_by = auth.uid());
create policy "comunicazioni: modifica admin" on public.announcements
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "comunicazioni: cancellazione admin" on public.announcements
  for delete to authenticated using (public.is_admin());

revoke all on public.announcements from anon, authenticated;
grant select, delete on public.announcements to authenticated;
grant insert (title, body, attachments), update (title, body, attachments)
  on public.announcements to authenticated;

revoke execute on function public.unread_announcements() from public, anon;
grant execute on function public.unread_announcements() to authenticated;

-- ---------------------------------------------------------------------
-- Archivio degli allegati (privato, massimo 20 MB per file)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('comunicazioni', 'comunicazioni', false, 20971520)
on conflict (id) do nothing;

create policy "allegati comunicazioni: lettura" on storage.objects
  for select to authenticated using (bucket_id = 'comunicazioni');
create policy "allegati comunicazioni: caricamento admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'comunicazioni' and public.is_admin());
create policy "allegati comunicazioni: cancellazione admin" on storage.objects
  for delete to authenticated using (bucket_id = 'comunicazioni' and public.is_admin());
