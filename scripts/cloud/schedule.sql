-- SADECE YENİ PROJEDE, KONTROLLERDEN SONRA. ÖNCE CRON, PG_NET VE VAULT HAZIR OLMALI.
begin;
do $$
begin
 if (select count(*) from vault.decrypted_secrets where name='nt_url' and decrypted_secret ~ '^https://[a-z0-9]+[.]supabase[.]co/functions/v1/nt-watch$')<>1
 or (select count(*) from vault.decrypted_secrets where name='nt_job' and length(decrypted_secret)>=32)<>1
 then raise exception 'TAKİP BAĞLANTISI HAZIR DEĞİL'; end if;
end; $$;
select cron.schedule('nt-watch','* * * * *',$job$
 select net.http_post(
  url:=(select decrypted_secret from vault.decrypted_secrets where name='nt_url'),
  headers:=jsonb_build_object('Content-Type','application/json','x-job-secret',(select decrypted_secret from vault.decrypted_secrets where name='nt_job')),
  body:='{}'::jsonb,timeout_milliseconds:=110000
 ) where not exists(select 1 from net.http_request_queue where url=(select decrypted_secret from vault.decrypted_secrets where name='nt_url'));
$job$);
commit;
