-- =====================================================================
-- Numero rosso sull'icona dell'app (badge) e nel menu.
-- Conta, per ogni persona:
--   comunicazioni   quelle non ancora lette
--   orario          i giorni con un orario uscito o cambiato, non ancora aperto
--   richieste       in ritardo o di cambio, in attesa (admin e chi gestisce l'orario)
--   registrazioni   da approvare (admin)
-- Va eseguita prima della messa online. Si può eseguire più di una volta.
-- =====================================================================

-- Una riga per ogni giorno che la persona deve ancora vedere: la scrive il trigger qui sotto,
-- la toglie l'app quando la persona apre l'orario di quel giorno.
create table if not exists public.schedule_news (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists schedule_news_day_idx on public.schedule_news (day);

alter table public.schedule_news enable row level security;
drop policy if exists "novità orario: lettura propria" on public.schedule_news;
create policy "novità orario: lettura propria" on public.schedule_news
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "novità orario: cancellazione propria" on public.schedule_news;
create policy "novità orario: cancellazione propria" on public.schedule_news
  for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.schedule_news from public, anon, authenticated;
grant select, delete on public.schedule_news to authenticated;

-- Le stesse persone che ricevono la notifica: alla pubblicazione tutti quelli in orario, con un
-- annullamento o un ripristino solo chi è in quegli allenamenti; sempre tutti i preparatori attivi.
-- Chi fa l'operazione la conosce già.
create or replace function public.track_schedule_news()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Rome')::date;
  changed jsonb;
begin
  delete from public.schedule_news where day < today;
  if new.published_at is null or new.published_snapshot is null then
    delete from public.schedule_news where day = new.day;
    return null;
  end if;
  if new.day < today then return null; end if;

  select coalesce(jsonb_agg(s.x), '[]'::jsonb) into changed
  from jsonb_array_elements(new.published_snapshot -> 'sessions') s(x)
  where tg_op = 'INSERT'
     or old.published_at is distinct from new.published_at
     or exists (
          select 1 from jsonb_array_elements(old.published_snapshot -> 'sessions') o(x)
          where o.x -> 'id' = s.x -> 'id'
            and coalesce((o.x ->> 'cancelled')::boolean, false) <> coalesce((s.x ->> 'cancelled')::boolean, false)
        );
  if changed = '[]'::jsonb then return null; end if;

  insert into public.schedule_news (user_id, day, updated_at)
  select p.id, new.day, clock_timestamp()
  from public.profiles p
  where p.id is distinct from auth.uid()
    and ((p.role::text = 'trainer' and p.active)
         or p.id in (
              select (person.x ->> 'id')::uuid
              from jsonb_array_elements(changed) s(x),
                   jsonb_array_elements(coalesce(s.x -> 'athletes', '[]') || coalesce(s.x -> 'coaches', '[]')) person(x)))
  on conflict (user_id, day) do update set updated_at = excluded.updated_at;
  return null;
end;
$$;
revoke execute on function public.track_schedule_news() from public, anon, authenticated;

drop trigger if exists track_schedule_news on public.training_days;
create trigger track_schedule_news
  after insert or update of published_at, published_snapshot on public.training_days
  for each row execute function public.track_schedule_news();

-- Le novità di una persona. Il controllo sui destinatari ripete la regola di lettura delle comunicazioni
-- (migration 22), perché qui non si può contare su chi ha fatto l'accesso: se cambia una, cambia anche l'altra.
create or replace function public.badge_counts(p_user uuid)
returns table (announcements int, schedule int, requests int, registrations int)
language sql stable security definer set search_path = public
as $$
  select
    (select count(*) from public.announcements a
      where a.created_at > p.announcements_seen_at
        and a.created_by is distinct from p.id
        and (p.role = 'admin'
             or a.audience = 'all'
             or (a.audience = 'athletes' and p.role::text = 'athlete')
             or (a.audience = 'coaches' and p.role::text = 'coach')
             or (a.audience = 'trainers' and p.role::text = 'trainer')
             or (a.audience = 'users' and p.id = any (a.recipients))))::int,
    (select count(*) from public.schedule_news n where n.user_id = p.id and n.day >= d.today)::int,
    case when p.role = 'admin' or (p.role::text in ('coach', 'trainer') and 'schedule' = any (p.permissions)) then
      (select count(*) from public.late_requests r where r.status = 'pending' and r.day >= d.today)
      + (select count(*) from public.change_requests r where r.status = 'pending' and r.day >= d.today)
    else 0 end::int,
    case when p.role = 'admin' then (select count(*) from public.profiles w where w.role::text = 'pending') else 0 end::int
  from public.profiles p, (select (now() at time zone 'Europe/Rome')::date as today) d
  where p.id = p_user and p.active and p.role::text <> 'pending'
$$;

-- Le proprie novità, per il menu
create or replace function public.my_badges()
returns table (announcements int, schedule int, requests int, registrations int)
language sql stable security definer set search_path = public
as $$
  select * from public.badge_counts(auth.uid())
$$;

-- Il numero da scrivere sull'icona di ogni dispositivo, da mandare insieme alla notifica
create or replace function public.push_badges(p_ids bigint[])
returns table (id bigint, badge int)
language sql stable security definer set search_path = public
as $$
  select ps.id, b.announcements + b.schedule + b.requests + b.registrations
  from public.push_subscriptions ps cross join lateral public.badge_counts(ps.user_id) b
  where ps.id = any (p_ids)
$$;

revoke execute on function public.badge_counts(uuid), public.my_badges(), public.push_badges(bigint[])
  from public, anon, authenticated;
grant execute on function public.my_badges() to authenticated;
grant execute on function public.badge_counts(uuid), public.push_badges(bigint[]) to service_role;

-- Fa vedere subito all'app la nuova tabella e le nuove funzioni
notify pgrst, 'reload schema';
