-- =====================================================================
-- Notifica dell'orario anche ai preparatori fisici
-- Quando l'admin pubblica (o aggiorna) un orario, oltre agli atleti e agli
-- allenatori inseriti lo ricevono tutti i preparatori fisici attivi, che
-- nelle sessioni non compaiono mai.
-- Si può eseguire anche più di una volta. Richiede le migration 09 e 14.
-- =====================================================================
create or replace function public.push_targets(d date)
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
      union
      select t.id from public.profiles t
      where t.role = 'trainer' and t.active and exists (select 1 from snap)
    )
    select ps.id, ps.endpoint, ps.p256dh, ps.auth, pr.language
    from public.push_subscriptions ps
    left join public.profiles pr on pr.id = ps.user_id
    where ps.user_id in (select uid from people);
end;
$$;

revoke execute on function public.push_targets(date) from public, anon;
grant execute on function public.push_targets(date) to authenticated;
