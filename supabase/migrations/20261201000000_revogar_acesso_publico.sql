-- Diagnóstico MK — defesa em profundidade: as tabelas só são acessadas pela Edge Function (service_role).
-- Além do RLS ligado (sem nenhuma política), tiramos todas as permissões de anon e authenticated.
-- Assim, mesmo que alguém crie uma política por engano, a chave pública do Supabase não alcança estes dados.
alter table public.raio_x_auditorias enable row level security;
alter table public.raio_x_auditorias force row level security;
revoke all on table public.raio_x_auditorias from anon, authenticated, public;
revoke all on table public.raio_x_leads from anon, authenticated, public;
-- a visão já usa security_invoker; reforçamos
alter view public.raio_x_leads set (security_invoker = true);
-- as funções de retenção e exclusão só rodam com service_role
revoke all on function public.raio_x_aplicar_retencao() from anon, authenticated, public;
revoke all on function public.raio_x_excluir_titular(text, text) from anon, authenticated, public;
