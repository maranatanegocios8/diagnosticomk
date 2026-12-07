-- Diagnóstico MK: anotações do guia SPIN, escritas pela equipe durante a reunião com o lead.
-- Uma linha por caixa (campo) de cada diagnóstico. Várias pessoas escrevem ao mesmo tempo: cada caixa tem uma trava
-- curta (editando_por/editando_ate), renovada enquanto a pessoa escreve. Se ela fechar a página, a trava vence sozinha.
-- Apagar o diagnóstico (retenção ou pedido do titular) apaga as anotações junto (on delete cascade).
create table if not exists public.raio_x_anotacoes (
  diagnostico_id  uuid not null references public.raio_x_auditorias (id) on delete cascade,
  campo           text not null check (campo ~ '^[a-z_]{1,20}$'),
  texto           text not null default '' check (char_length(texto) <= 5000),
  salvo_por       text null,
  salvo_em        timestamptz null,
  editando_por    uuid null,
  editando_nome   text null,
  editando_ate    timestamptz null,
  primary key (diagnostico_id, campo)
);

alter table public.raio_x_anotacoes enable row level security;
alter table public.raio_x_anotacoes force row level security;
revoke all on table public.raio_x_anotacoes from anon, authenticated, public;

-- Pega, renova ou solta a trava de uma caixa e, em "salvar", grava o texto. Tudo numa transação, com a linha travada
-- (for update): duas pessoas clicando na mesma caixa ao mesmo tempo não ficam as duas com ela.
-- Devolve ok=false (e quem está escrevendo) quando outra pessoa tem a trava válida.
create or replace function public.raio_x_anotar(p_diag uuid, p_campo text, p_user uuid, p_nome text, p_acao text, p_texto text, p_segundos int default 20)
returns table (ok boolean, editando text, texto text, salvo_por text, salvo_em timestamptz)
language plpgsql
security invoker
set search_path = public
as $$
declare
  r public.raio_x_anotacoes;
begin
  if p_acao not in ('editar', 'salvar', 'soltar') then raise exception 'acao invalida'; end if;
  insert into public.raio_x_anotacoes (diagnostico_id, campo) values (p_diag, p_campo) on conflict do nothing;
  select * into r from public.raio_x_anotacoes a where a.diagnostico_id = p_diag and a.campo = p_campo for update;
  if r.editando_por is not null and r.editando_por <> p_user and r.editando_ate > now() then
    return query select false, r.editando_nome, r.texto, r.salvo_por, r.salvo_em;
    return;
  end if;
  if p_acao = 'soltar' then
    update public.raio_x_anotacoes a set editando_por = null, editando_nome = null, editando_ate = null
     where a.diagnostico_id = p_diag and a.campo = p_campo returning * into r;
  elsif p_acao = 'salvar' then
    update public.raio_x_anotacoes a set texto = coalesce(p_texto, ''), salvo_por = p_nome, salvo_em = now(),
           editando_por = p_user, editando_nome = p_nome, editando_ate = now() + make_interval(secs => p_segundos)
     where a.diagnostico_id = p_diag and a.campo = p_campo returning * into r;
  else
    update public.raio_x_anotacoes a set editando_por = p_user, editando_nome = p_nome, editando_ate = now() + make_interval(secs => p_segundos)
     where a.diagnostico_id = p_diag and a.campo = p_campo returning * into r;
  end if;
  return query select true, null::text, r.texto, r.salvo_por, r.salvo_em;
end;
$$;

revoke all on function public.raio_x_anotar(uuid, text, uuid, text, text, text, int) from public, anon, authenticated;
grant execute on function public.raio_x_anotar(uuid, text, uuid, text, text, text, int) to service_role;
