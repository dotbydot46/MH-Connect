create extension if not exists pg_cron;
-- Keep the encryption key outside the project source. Never include it in an API response.
do $$
begin
  if not exists(select 1 from vault.secrets where name='mh_print_v1') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'mh_print_v1');
  end if;
end;
$$;
select cron.schedule('mh-expire','* * * * *','select mh.sweep()');
