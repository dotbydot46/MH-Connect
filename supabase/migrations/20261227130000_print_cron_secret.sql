-- The hourly print-maintenance job sends a secret from Vault; the function checks it here,
-- so the secret never has to be copied into Edge Function settings.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'print_cron_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'print_cron_secret',
      'Sent as x-cron-secret by the hourly print-maintenance job'
    );
  end if;
end
$$;

create or replace function public.print_cron_secret_valid(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select length(coalesce(candidate, '')) >= 32
    and exists (
      select 1 from vault.decrypted_secrets
      where name = 'print_cron_secret' and decrypted_secret = candidate
    );
$$;

revoke all on function public.print_cron_secret_valid(text) from public, anon, authenticated;
grant execute on function public.print_cron_secret_valid(text) to service_role;
