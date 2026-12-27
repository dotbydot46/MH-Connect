-- Newer Supabase projects no longer grant API roles access to new public tables by default.
-- Only the Edge Functions (service_role) touch these tables.
grant select, insert, update, delete on public.print_orders to service_role;
grant select, insert, update, delete on public.print_staff to service_role;
