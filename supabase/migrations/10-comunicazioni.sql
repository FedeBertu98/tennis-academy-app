-- =====================================================================
-- Comunicazioni: avvisi dell'admin, con allegati, a tutti, a un ruolo o
-- a singoli utenti. Si può eseguire anche più di una volta.
-- =====================================================================

create table if not exists public.announcements (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(title) between 1 and 150),
  body        text not null default '' check (char_length(body) <= 10000),
  -- elenco di { path, name, size, type }: i file stanno nell'archivio "comunicazioni"
  attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array'),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists announcements_created_idx on public.announcements (created_at desc);

-- Destinatari: tutti, solo atleti, solo allenatori o le persone elencate in "recipients"
alter table public.announcements
  add column if not exists audience text not null default 'all'
    check (audience in ('all', 'athletes', 'coaches', 'users')),
  add column if not exists recipients uuid[] not null default '{}';

-- Fino a quando ciascuno ha letto: serve per il numero di comunicazioni nuove nel menu.
-- Chi si iscrive dopo parte da zero, senza le comunicazioni vecchie segnate come nuove.
alter table public.profiles add column if not exists announcements_seen_at timestamptz not null default now();
grant update (announcements_seen_at) on public.profiles to authenticated;

-- Quante comunicazioni non ha ancora visto chi chiama (escluse quelle scritte da lui).
-- Senza "security definer": conta solo le comunicazioni che le regole sotto gli fanno vedere.
create or replace function public.unread_announcements()
returns int
language sql stable set search_path = public
as $$
  select count(*)::int
  from public.announcements a join public.profiles p on p.id = auth.uid()
  where a.created_at > p.announcements_seen_at and a.created_by is distinct from p.id
$$;

-- ---------------------------------------------------------------------
-- Sicurezza: legge solo chi è tra i destinatari, scrive solo l'admin
-- ---------------------------------------------------------------------
alter table public.announcements enable row level security;

drop policy if exists "comunicazioni: lettura" on public.announcements;
create policy "comunicazioni: lettura" on public.announcements
  for select to authenticated using (
    public.is_admin()
    or audience = 'all'
    or (audience = 'athletes' and public.my_role() = 'athlete')
    or (audience = 'coaches' and public.my_role() = 'coach')
    or (audience = 'users' and auth.uid() = any (recipients))
  );
drop policy if exists "comunicazioni: inserimento admin" on public.announcements;
create policy "comunicazioni: inserimento admin" on public.announcements
  for insert to authenticated with check (public.is_admin() and created_by = auth.uid());
drop policy if exists "comunicazioni: modifica admin" on public.announcements;
create policy "comunicazioni: modifica admin" on public.announcements
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "comunicazioni: cancellazione admin" on public.announcements;
create policy "comunicazioni: cancellazione admin" on public.announcements
  for delete to authenticated using (public.is_admin());

revoke all on public.announcements from anon, authenticated;
grant select, delete on public.announcements to authenticated;
grant insert (title, body, attachments, audience, recipients), update (title, body, attachments, audience, recipients)
  on public.announcements to authenticated;

revoke execute on function public.unread_announcements() from public, anon;
grant execute on function public.unread_announcements() to authenticated;

-- ---------------------------------------------------------------------
-- Archivio degli allegati (privato, massimo 20 MB per file)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('comunicazioni', 'comunicazioni', false, 20971520)
on conflict (id) do nothing;

-- Un allegato lo apre solo chi può leggere la comunicazione che lo contiene
drop policy if exists "allegati comunicazioni: lettura" on storage.objects;
create policy "allegati comunicazioni: lettura" on storage.objects
  for select to authenticated using (
    bucket_id = 'comunicazioni'
    and (
      public.is_admin()
      or exists (
        select 1 from public.announcements a
        where a.attachments @> jsonb_build_array(jsonb_build_object('path', objects.name))
      )
    )
  );
drop policy if exists "allegati comunicazioni: caricamento admin" on storage.objects;
create policy "allegati comunicazioni: caricamento admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'comunicazioni' and public.is_admin());
drop policy if exists "allegati comunicazioni: cancellazione admin" on storage.objects;
create policy "allegati comunicazioni: cancellazione admin" on storage.objects
  for delete to authenticated using (bucket_id = 'comunicazioni' and public.is_admin());
