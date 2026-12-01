-- Diagnóstico MK — Maranata Marketing
-- Tabela que guarda cada lead + a auditoria gerada para ele.

create extension if not exists pgcrypto;

create table if not exists public.raio_x_auditorias (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  -- andamento: scraping -> collecting -> done | error
  status            text not null default 'scraping',
  lock_at           timestamptz,
  erro              text,

  -- lead
  nome              text not null,
  whatsapp          text not null,
  email             text not null,
  consentimento     boolean not null default false,

  -- negócio
  negocio           text not null,
  segmento          text not null,
  cidade            text not null,
  bairro            text,
  instagram         text,
  tiktok            text,
  site              text,
  maps_url          text,
  respostas         jsonb not null default '{}'::jsonb,

  -- bastidores
  apify_runs        jsonb not null default '{}'::jsonb,
  dados             jsonb,
  score             integer,          -- nota geral x10 (ex.: 64 = 6,4 de 10)
  resultado         jsonb,

  -- qualificação comercial (calculada quando o relatório fica pronto)
  temperatura       text,             -- quente | morno | frio
  lead_pontos       integer,
  qualificacao      jsonb,            -- { pontos, temperatura, motivos[] }
  avisos_enviados   jsonb not null default '{}'::jsonb,  -- e-mail e webhooks já disparados

  -- origem
  pagina_url        text,             -- endereço da página, para montar o link do relatório
  ip                text,
  user_agent        text,
  utm               jsonb not null default '{}'::jsonb,

  -- comercial (para você usar no CRM)
  etapa_comercial   text not null default 'novo',  -- novo | contatado | reuniao | proposta | cliente | perdido
  observacoes       text
);

create index if not exists raio_x_created_idx  on public.raio_x_auditorias (created_at desc);
create index if not exists raio_x_whatsapp_idx on public.raio_x_auditorias (whatsapp, created_at desc);
create index if not exists raio_x_ip_idx       on public.raio_x_auditorias (ip, created_at desc);
create index if not exists raio_x_status_idx   on public.raio_x_auditorias (status);

create or replace function public.raio_x_touch_updated_at()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists raio_x_touch on public.raio_x_auditorias;
create trigger raio_x_touch
  before update on public.raio_x_auditorias
  for each row execute function public.raio_x_touch_updated_at();

-- Segurança: RLS ligado e NENHUMA policy pública.
-- Só a Edge Function (que usa a service role) lê e grava. Ninguém de fora
-- consegue listar os leads com a chave pública do projeto.
alter table public.raio_x_auditorias enable row level security;

-- Visão prática para acompanhar os leads no painel do Supabase (Table Editor / SQL).
create or replace view public.raio_x_leads
with (security_invoker = true) as
select
  created_at,
  temperatura,
  lead_pontos,
  nome,
  whatsapp,
  email,
  negocio,
  segmento,
  cidade,
  respostas ->> 'faturamento' as faturamento,
  respostas ->> 'investimento' as investimento_marketing,
  respostas ->> 'objetivo' as objetivo,
  round(score / 10.0, 1) as nota,
  resultado -> 'faca_agora' -> 0 ->> 'titulo' as acao_principal,
  qualificacao -> 'motivos' as motivos,
  status,
  etapa_comercial,
  resultado ->> 'link' as link_relatorio,
  utm ->> 'utm_source' as origem,
  id
from public.raio_x_auditorias
order by created_at desc;
