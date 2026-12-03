-- Presença em chats de IA (ChatGPT, Gemini, Perplexity, Claude): resultado da consulta feita pelo OpenRouter
-- em paralelo aos robôs da Apify. Fica só no banco (a política RLS da tabela já impede leitura pública).
alter table public.raio_x_auditorias add column if not exists ia jsonb;
