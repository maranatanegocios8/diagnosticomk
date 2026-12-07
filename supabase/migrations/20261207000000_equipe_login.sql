-- Diagnóstico MK — área interna com login.
-- Quem pode entrar na área interna: cada pessoa tem uma conta no Supabase Auth e uma linha aqui.
-- Sem linha nesta tabela, a função recusa o acesso, mesmo com uma conta válida no Auth.
create table if not exists public.raio_x_equipe (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  email          text not null unique,
  nome           text not null,
  papel          text not null check (papel in ('admin', 'membro')),
  criado_em      timestamptz not null default now(),
  convidado_por  uuid null
);

-- Lista leve dos diagnósticos para a tabela da área interna (sem os dados brutos).
-- "expirado": a retenção já apagou os dados brutos (12 meses) e o plano não pode mais ser recalculado.
create or replace view public.raio_x_lista with (security_invoker = true) as
select id, created_at, negocio, segmento, cidade, nome, score, temperatura, status,
       (dados is null) as expirado
  from public.raio_x_auditorias;

-- Mesma defesa das outras tabelas: só a Edge Function (service_role) acessa.
alter table public.raio_x_equipe enable row level security;
alter table public.raio_x_equipe force row level security;
revoke all on table public.raio_x_equipe from anon, authenticated, public;
revoke all on table public.raio_x_lista from anon, authenticated, public;
