-- =====================================================================
-- Lingua di ogni utente (italiano o inglese)
-- =====================================================================

-- null = non ancora scelta: l'app e le notifiche usano l'italiano
alter table public.profiles add column if not exists language text check (language in ('it', 'en'));
grant update (language) on public.profiles to authenticated;

-- I dispositivi da avvisare alla pubblicazione dell'orario riportano anche la lingua
drop function if exists public.push_targets(date);
create function public.push_targets(d date)
returns table (id bigint, endpoint text, p256dh text, auth text, language text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un amministratore';
  end if;
  return query
    with snap as (
      select published_snapshot s from public.training_days where day = d and published_at is not null
    ), people as (
      select (p->>'id')::uuid as uid
      from snap, jsonb_array_elements(snap.s->'sessions') sess,
           lateral (
             select jsonb_array_elements(sess->'athletes') p
             union all
             select jsonb_array_elements(sess->'coaches')
           ) x
    )
    select ps.id, ps.endpoint, ps.p256dh, ps.auth, pr.language
    from public.push_subscriptions ps
    left join public.profiles pr on pr.id = ps.user_id
    where ps.user_id in (select uid from people);
end;
$$;

revoke execute on function public.push_targets(date) from public, anon;
grant execute on function public.push_targets(date) to authenticated;
