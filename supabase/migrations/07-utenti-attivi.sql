-- =====================================================================
-- Utenti attivi / disattivati (senza eliminarli)
-- =====================================================================
alter table public.profiles add column if not exists active boolean not null default true;
grant update (active) on public.profiles to service_role;   -- solo il server (azione admin) può cambiarlo
grant select on public.profiles to service_role;
