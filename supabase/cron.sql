-- =====================================================================
-- Meu Planner — agendador que dispara os lembretes a cada minuto
-- Rode DEPOIS de publicar a função "enviar-lembretes".
-- Antes de rodar, troque:
--   SEU-PROJETO      → o identificador do seu projeto (aparece na URL: https://SEU-PROJETO.supabase.co)
--   SEU-CRON-SECRET  → a mesma senha que você colocou no segredo CRON_SECRET da função
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- remove um agendamento anterior com o mesmo nome (se existir)
select cron.unschedule(jobid) from cron.job where jobname = 'meu-planner-lembretes';

select cron.schedule(
  'meu-planner-lembretes',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://SEU-PROJETO.supabase.co/functions/v1/enviar-lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SEU-CRON-SECRET'),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- Para conferir se está rodando:
--   select * from cron.job_run_details order by start_time desc limit 10;
--   select * from net._http_response order by created desc limit 10;
-- Para desligar:
--   select cron.unschedule('meu-planner-lembretes');
