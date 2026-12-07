# Área interna com login — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar a chave única da página interna por login individual (Supabase Auth), com tabela de todos os diagnósticos e gestão da equipe, mantendo o diagnóstico interno atual.

**Architecture:** a página `interno.html` fala só com a Edge Function `raio-x`. A função faz o login no Supabase Auth (REST `/auth/v1/token`), valida o token em toda rota interna e confere a tabela `raio_x_equipe`. Convites e recuperação de senha são links gerados pelo Auth Admin (`generateLink`) e enviados pelo Resend.

**Tech Stack:** HTML/JS sem framework (Vercel), Deno + supabase-js v2 na Edge Function, Postgres (Supabase), Resend.

**Spec:** `docs/superpowers/specs/2026-12-07-login-interno-design.md`

## Global Constraints

- Projeto Supabase `bbsxehjrfoxbfvhtlvbo`. Deploy: `SUPABASE_ACCESS_TOKEN=… npx --yes supabase@3.4.0 functions deploy raio-x --no-verify-jwt --remote=bbsxehjrfoxbfvhtlvbo --use-api --yes`. SQL e config do Auth pela Management API (`https://api.supabase.com/v1/projects/bbsxehjrfoxbfvhtlvbo/...`). **Nunca** `supabase config push`.
- Endereço da página: `https://diagnostico.maranatamarketing.com/interno` (também `redirect_to` dos links).
- Senha mínima: 10 caracteres. Convite vale 24 h (`mailer_otp_exp: 86400`); recuperação vale 1 h (checado pela função).
- Limites: login 5/min por conexão e 20/h por e-mail; recuperação 3/h por e-mail.
- Status na tabela: `Pronto`, `Processando`, `Falhou`, `Dados expirados` (status `done` e `dados` nulo).
- Tabela: 50 por página, mais recente primeiro; colunas data, código, empresa, ramo, cidade, nota (score/10), temperatura, status.
- Papéis: `admin` e `membro`. Não remover a si mesmo nem o último admin.
- Tabelas novas com a mesma defesa das atuais: RLS ligado e forçado, sem políticas, `revoke all … from anon, authenticated, public`.
- `index.ts` contém o e-mail de contato: **não ler por Bash** (o hook de privacidade bloqueia). Usar Read/Grep/Edit.
- Textos para a equipe em português simples. Visual: tema escuro atual de `interno.html`.

## Review Focus

1. Busca com `,` `(` `)` `*` `%` ou aspas: não pode quebrar o filtro do PostgREST nem ampliar a consulta; procura o texto literal. → teste `limparBusca` na Task 2.
2. Página aberta por mais de 1 hora: o token vence e a próxima ação renova sozinho, sem voltar ao login. → verificação na Task 5.
3. Pessoa removida com a aba aberta: o próximo pedido recebe 401 e a página volta ao login. → verificação na Task 4.
4. Conta do Auth que não está em `raio_x_equipe`: login recusado com a mesma mensagem de senha errada. → verificação na Task 3.
5. Link de convite vencido ou já usado: mensagem "Este link expirou. Peça um novo." em vez de tela em branco. → verificação na Task 5.

---

### Task 1: Tabela da equipe e visão da lista

**Files:**
- Create: `supabase/migrations/20261207000000_equipe_login.sql`

**Interfaces:**
- Produces: tabela `public.raio_x_equipe(user_id uuid primary key references auth.users on delete cascade, email text not null unique, nome text not null, papel text not null check (papel in ('admin','membro')), criado_em timestamptz not null default now(), convidado_por uuid null)`; visão `public.raio_x_lista` (security_invoker) com `id, created_at, negocio, segmento, cidade, nome, score, temperatura, status, (dados is null) as expirado`.

- [ ] **Step 1:** Escrever a migração com a tabela, a visão, RLS ligado e forçado na tabela e `revoke all` de `anon, authenticated, public` nas duas.
- [ ] **Step 2:** Aplicar pela Management API (`POST /database/query` com o conteúdo do arquivo). Esperado: `[]`, sem erro.
- [ ] **Step 3:** Verificar: `select has_table_privilege('anon','public.raio_x_equipe','select'), has_table_privilege('anon','public.raio_x_lista','select')`. Esperado: `false, false`.
- [ ] **Step 4:** Commit `feat(interno): tabela da equipe e visão da lista`.

### Task 2: Regras puras da equipe (com testes)

**Files:**
- Create: `supabase/functions/raio-x/equipe.ts`
- Test: `supabase/functions/raio-x/equipe_test.ts`

**Interfaces:**
- Produces (exportadas de `equipe.ts`):
  - `validarSenha(s: string): string | null` (mensagem de erro ou null)
  - `rotuloStatus(r: { status: string; expirado: boolean }): "Pronto" | "Processando" | "Falhou" | "Dados expirados"`
  - `limparBusca(q: string): { codigo: string } | { texto: string } | null`
  - `motivoNaoRemover(alvoId: string, meuId: string, admins: string[], papelAlvo: string): string | null`
  - `emailEquipe(tipo: "convite" | "recuperacao", link: string, nome: string): { assunto: string; html: string; texto: string }`

- [ ] **Step 1: Testes que falham** em `equipe_test.ts` (`Deno.test` + `assertEquals` de `jsr:@std/assert`):
  - `validarSenha("123456789")` → mensagem; `validarSenha("abcdefghij")` → `null`; senha com espaço no começo/fim → mensagem.
  - `rotuloStatus({status:"done",expirado:false})` → `"Pronto"`; `{status:"done",expirado:true}` → `"Dados expirados"`; `{status:"erro",…}` → `"Falhou"`; `{status:"scraping",…}` e `{status:"pending",…}` → `"Processando"`.
  - `limparBusca("ef36ed5d")` e `limparBusca("EF36ED5D")` → `{codigo:"ef36ed5d"}`; `limparBusca("  Karol, (teste)* % ")` → `{texto:"Karol teste"}`; `limparBusca("   ")` → `null`; texto limitado a 60 caracteres.
  - `motivoNaoRemover("a","a",["a","b"],"admin")` → mensagem (si mesmo); `motivoNaoRemover("b","a",["b"],"admin")` → mensagem (último admin); `motivoNaoRemover("c","a",["a"],"membro")` → `null`.
  - `emailEquipe("convite","https://x/y","Ana").html` contém `https://x/y` e `Ana`; o `html` escapa `<` em `nome`.
- [ ] **Step 2:** `npx --yes deno test supabase/functions/raio-x/equipe_test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `equipe.ts`. `limparBusca`: 8 caracteres hex → código; senão remove tudo fora de letras (com acento), números, espaço, `@ . - _`, junta espaços. `emailEquipe`: mesmo visual dos e-mails do relatório (fundo escuro, logo de `logo_email.ts`), botão "Criar minha senha" (convite) ou "Definir nova senha" (recuperação), aviso de validade (24 h / 1 h).
- [ ] **Step 4:** Rodar de novo → PASS.
- [ ] **Step 5:** Commit `feat(interno): regras da equipe com testes`.

### Task 3: Login, sessão e senha na função

**Files:**
- Modify: `supabase/functions/raio-x/index.ts` (roteador em `Deno.serve`, antes do `POST → iniciar`; novas funções perto de `consultarInterno`)

**Interfaces:**
- Consumes: `validarSenha`, `emailEquipe` (Task 2); `db`, `json`, `estourou`, `muitas`, `ipDe`, `RESEND_API_KEY`, `EMAIL_REMETENTE` (já existem).
- Produces:
  - `async function membroDe(req: Request): Promise<{ id: string; email: string; nome: string; papel: "admin" | "membro" } | null>`: lê `Authorization: Bearer`, `db.auth.getUser(token)`, confere `raio_x_equipe`.
  - Rotas (JSON): `POST ?auth=login {email, senha}` → `{ access_token, refresh_token, expires_at, usuario }`; `POST ?auth=renovar {refresh_token}` → mesmo formato; `POST ?auth=sair` (Bearer) → `{ ok: true }`; `GET ?auth=eu` (Bearer) → `{ usuario }`; `POST ?auth=recuperar {email}` → sempre `{ ok: true }`; `POST ?auth=senha {senha}` (Bearer do link) → `{ ok: true }`.

- [ ] **Step 1:** Configurar o Auth pela Management API (`PATCH /config/auth`): `disable_signup: true`, `site_url` e `uri_allow_list` = endereço da página, `mailer_otp_exp: 86400`, `password_min_length: 10`. Verificar com `GET /config/auth`.
- [ ] **Step 2:** Implementar as rotas. Login: `POST ${SUPABASE_URL}/auth/v1/token?grant_type=password` com `apikey: SUPABASE_ANON_KEY`; se o usuário não estiver em `raio_x_equipe`, encerra a sessão e responde 401 "E-mail ou senha incorretos." (mesma mensagem da senha errada). Renovar: `grant_type=refresh_token` + mesma checagem. Recuperar: só gera link (`db.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } })`) se o e-mail estiver na equipe; envia por Resend com `emailEquipe("recuperacao", …)`. Senha: exige `membroDe`, `amr` do token com `recovery` ou `invite`/`otp`; se for `recovery` e `recovery_sent_at` tiver mais de 1 h, 401 "Este link expirou. Peça um novo."; `validarSenha`; `db.auth.admin.updateUserById(id, { password })`. Limites do Global Constraints. CORS: tirar `x-chave-interna` só na Task 4.
- [ ] **Step 3:** Deploy.
- [ ] **Step 4: Verificar com uma conta temporária** (criada pelo Admin API com senha aleatória, e-mail `teste-<aleatório>@example.com`, inserida em `raio_x_equipe` como `admin`), por curl com `Origin` do site:
  - login certo → 200 com tokens; senha errada → 401 "E-mail ou senha incorretos.";
  - conta do Auth **fora** da equipe → 401 com a mesma mensagem;
  - `?auth=eu` com token → usuário; sem token → 401;
  - `?auth=renovar` → tokens novos; `?auth=sair` → depois disso `renovar` com o refresh antigo falha;
  - cadastro público (`POST /auth/v1/signup` com a chave anon) → recusado;
  - 6 logins errados seguidos → 429.
- [ ] **Step 5:** Commit `feat(interno): login, sessão e senha pela função`.

### Task 4: Lista, diagnóstico interno com login e equipe

**Files:**
- Modify: `supabase/functions/raio-x/index.ts` (`consultarInterno`, roteador, CORS)

**Interfaces:**
- Consumes: `membroDe` (Task 3); `rotuloStatus`, `limparBusca`, `motivoNaoRemover`, `emailEquipe` (Task 2); visão `raio_x_lista` (Task 1).
- Produces: `GET ?lista&q=&pagina=` → `{ itens: [{ id, codigo, criado_em, negocio, segmento, cidade, nota, temperatura, status, rotulo }], total, pagina, por_pagina: 50 }`; `GET ?interno=CODIGO` (Bearer, mesma resposta de hoje); `GET ?equipe` → `{ membros: [{ user_id, nome, email, papel, criado_em, pendente }] }` (admin); `POST ?equipe=convidar {email, nome, papel}` (admin); `POST ?equipe=remover {user_id}` (admin); `POST ?equipe=iniciar` (sem login, só com a tabela vazia: convida como admin o e-mail de `EMAIL_COPIA`, lido do ambiente, nunca do pedido).

- [ ] **Step 1:** `consultarInterno`: trocar a checagem de `INTERNO_CHAVE` por `membroDe` (401 "Entre novamente." sem membro). Tirar `INTERNO_CHAVE`, `iguais` e o cabeçalho `x-chave-interna` do CORS. A mensagem de dados vencidos passa a ser "Os dados deste diagnóstico já expiraram (mais de 12 meses)." quando `status === "done"` e `dados` nulo.
- [ ] **Step 2:** `?lista`: consulta `raio_x_lista` com `count: "exact"`, ordem `created_at desc`, `range` de 50; busca por código (faixa de `id`, como em `consultarInterno`) ou `or(negocio.ilike.*t*,nome.ilike.*t*,cidade.ilike.*t*)` com o texto de `limparBusca`.
- [ ] **Step 3:** Rotas da equipe. Convidar: e-mail já na equipe → 409 "Essa pessoa já faz parte da equipe."; `generateLink({ type: "invite", … })`, insere em `raio_x_equipe` com `convidado_por`, envia `emailEquipe("convite", …)`. Remover: `motivoNaoRemover`; apaga de `raio_x_equipe` e `db.auth.admin.deleteUser`. `pendente` = usuário sem `last_sign_in_at`. Iniciar: 409 se já houver alguém na equipe.
- [ ] **Step 4:** Deploy.
- [ ] **Step 5: Verificar com a conta temporária:** `?lista` → 200 com itens e `rotulo`; busca `EF36ED5D` → 1 item; busca `a,(b)*` → 200 (sem erro 500); `?interno=EF36ED5D` com token → 200, sem token → 401, com o cabeçalho antigo `x-chave-interna` → 401; `?equipe` como `membro` → 403; remover a si mesmo → 400 com a mensagem; criar segunda conta temporária, removê-la e conferir que o token dela passa a receber 401; `?equipe=iniciar` com a tabela não vazia → 409.
- [ ] **Step 6:** Commit `feat(interno): lista de diagnósticos e equipe com login`.

### Task 5: Telas da página interna

**Files:**
- Modify: `interno.html` (cabeçalho, formulário, script de entrada; `desenhar(j)` fica igual, exceto o botão "Voltar à lista")

**Interfaces:**
- Consumes: rotas das Tasks 3 e 4.
- Produces: telas `login`, `criar-senha`, `lista`, `plano`, `equipe`; sessão em `localStorage["mk_sessao"] = { access_token, refresh_token, expires_at, usuario }`; `async function api(caminho: string, opcoes?: RequestInit): Promise<any>` que renova o token 60 s antes de vencer e, num 401, tenta renovar uma vez e senão volta ao login.

- [ ] **Step 1:** Cabeçalho: marca + (logado) "Diagnósticos", "Equipe" (só admin), nome da pessoa e "Sair". Sai o formulário de código + chave.
- [ ] **Step 2:** Login (e-mail, senha, "Esqueci minha senha" → pede o e-mail e mostra "Se o e-mail for da equipe, enviamos o link."). Criar senha: abre quando o `location.hash` traz `access_token` com `type=invite` ou `type=recovery` (limpa o hash da barra); com `error_code`/`error_description` no hash mostra "Este link expirou. Peça um novo."; senha + confirmação, mínimo 10.
- [ ] **Step 3:** Lista: busca (com espera de 300 ms ao digitar), tabela com as colunas do Global Constraints, status colorido, paginação "Anteriores / Próximos" e total. Linha `Pronto` abre `?id=CODIGO` (com `history.pushState`); outras não abrem. No celular, a tabela rola na horizontal.
- [ ] **Step 4:** Plano: `?id=` chama `api("?interno=…")` e `desenhar(j)`; botão "Voltar à lista". O botão voltar do navegador funciona (`popstate`).
- [ ] **Step 5:** Equipe (admin): lista de membros (pendente = "Convite enviado"), formulário convidar (nome, e-mail, papel) e botão remover com confirmação.
- [ ] **Step 6: Verificar:** sintaxe do script (`new Function` sobre o `<script>`, como já se faz); no navegador, com a conta temporária: login, lista, busca, abrir plano, voltar, equipe, sair. Simular token vencido (editar `expires_at` no `localStorage` para o passado) → a próxima ação renova sem voltar ao login. Abrir um link de convite já usado → mensagem de link expirado.
- [ ] **Step 7:** Commit `feat(interno): login, lista e equipe na página interna` e push (Vercel publica).

### Task 6: Colocar no ar

**Files:**
- Modify: `README.md` (seção da página interna: login, equipe, fim da `INTERNO_CHAVE`)

- [ ] **Step 1:** Apagar as contas temporárias (Admin API) e conferir `select count(*) from raio_x_equipe` = 0.
- [ ] **Step 2:** `POST ?equipe=iniciar` → convite enviado para o e-mail de contato da Maranata. Conferir 1 linha em `raio_x_equipe` com papel `admin`.
- [ ] **Step 3:** Apagar o secret: `npx --yes supabase@3.4.0 secrets unset INTERNO_CHAVE --remote=bbsxehjrfoxbfvhtlvbo --yes`.
- [ ] **Step 4:** Atualizar o README e fazer commit + push `docs: área interna com login`.
