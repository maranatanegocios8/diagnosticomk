-- Diagnóstico MK: prazos de guarda e atendimento de pedidos de exclusão (LGPD)
-- Os prazos aqui são os mesmos publicados em privacidade.html. Se mudar um, mude o outro.

-- 1) Retenção automática
--    6 meses  : IP e navegador (registro de acesso exigido pelo Marco Civil da Internet, art. 15)
--    12 meses : dados brutos coletados dos perfis públicos (o relatório continua disponível)
--    24 meses : o Diagnóstico MK inteiro, salvo quem virou cliente (aí os dados seguem o contrato)
create or replace function public.raio_x_aplicar_retencao()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_ip int; n_dados int; n_apagados int;
begin
  update public.raio_x_auditorias
     set ip = null, user_agent = null
   where created_at < now() - interval '6 months'
     and (ip is not null or user_agent is not null);
  get diagnostics n_ip = row_count;

  update public.raio_x_auditorias
     set dados = null, apify_runs = null
   where created_at < now() - interval '12 months'
     and (dados is not null or apify_runs is not null);
  get diagnostics n_dados = row_count;

  delete from public.raio_x_auditorias
   where created_at < now() - interval '24 months'
     and etapa_comercial <> 'cliente';
  get diagnostics n_apagados = row_count;

  return jsonb_build_object('ip_removido', n_ip, 'dados_brutos_removidos', n_dados, 'raio_x_apagados', n_apagados);
end;
$$;

revoke all on function public.raio_x_aplicar_retencao() from public, anon, authenticated;

-- roda todo dia às 03:15 (horário do servidor, UTC)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'raio-x-retencao';
select cron.schedule('raio-x-retencao', '15 3 * * *', $$select public.raio_x_aplicar_retencao();$$);

-- 2) Pedido de exclusão de um titular (art. 18, VI da LGPD)
--    uso: select public.raio_x_excluir_titular('pessoa@email.com', null);
--         select public.raio_x_excluir_titular(null, '5511999999999');
create or replace function public.raio_x_excluir_titular(p_email text, p_whatsapp text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if coalesce(p_email, '') = '' and coalesce(p_whatsapp, '') = '' then
    raise exception 'Informe o e-mail ou o WhatsApp do titular';
  end if;
  delete from public.raio_x_auditorias
   where (coalesce(p_email, '') <> '' and lower(email) = lower(trim(p_email)))
      or (coalesce(p_whatsapp, '') <> '' and whatsapp = regexp_replace(p_whatsapp, '\D', '', 'g'));
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.raio_x_excluir_titular(text, text) from public, anon, authenticated;
