# Área interna com login e tabela de diagnósticos

Data: 07/12/2026

## Por que

Hoje a página interna (`interno.html`) abre um diagnóstico por vez, pedindo o código e uma **chave única da equipe** (secret `INTERNO_CHAVE`, enviada no cabeçalho `x-chave-interna`). Problemas:

- a chave é a mesma para todos: tirar alguém exige trocar e redistribuir;
- não há lugar para ver todos os diagnósticos; a equipe precisa receber o código pelo WhatsApp;
- o dono não quer que a senha passe por ninguém (nem pela conversa com o assistente).

Pedido do dono, nas palavras dele: manter o que já existe (o diagnóstico interno), criar um sistema de login e uma página com a tabela dos diagnósticos, de onde se abre o diagnóstico interno que já existe.

## Objetivos

1. Tela de login própria da Maranata (visual escuro do site), em `/interno`. Ninguém precisa abrir o painel do Supabase.
2. Uma conta por pessoa da equipe (e-mail e senha). Senha escolhida pela própria pessoa, por link de convite. "Esqueci minha senha".
3. Depois do login, a tabela de todos os diagnósticos, mais recentes primeiro, com busca. Clicar numa linha abre o diagnóstico interno atual (sem mudar o conteúdo dele).
4. Administradores convidam e removem pessoas dentro da própria área interna.

## Fora do escopo

- Funil comercial: editar `etapa_comercial` ou `observacoes`, kanban, lembretes. Os campos existem no banco, mas o dono pediu só consulta.
- Exportar planilha, gráficos, painel de métricas.
- Dois fatores (2FA), login com Google, registro de quem abriu o quê.
- Qualquer mudança no relatório do lead, no quiz ou no conteúdo do plano interno.

## O que não pode acontecer (anti-objetivos)

- Alguém de fora criar conta sozinho (cadastro público tem de ficar **desligado**).
- Uma pessoa removida continuar vendo dados (nem pela sessão já aberta).
- Dados do diagnóstico chegarem ao navegador sem login válido de alguém da equipe.
- Senhas passarem pelo assistente, por e-mail em texto ou pelo código.
- A tabela ou o plano serem indexados (já há `noindex` e `Disallow: /interno` no robots.txt; manter).

## Abordagens consideradas

- **A. Contas individuais com o Supabase Auth (escolhida pelo dono).** Cada pessoa com e-mail e senha; o Supabase guarda as contas e cuida de senha, convite e recuperação. Remover alguém não afeta os outros.
- B. Um login compartilhado. Mais simples, mas repete o problema da chave única.
- C. Sistema de senhas próprio. Sem vantagem sobre A e mais risco de erro de segurança.

## Como fica (decidido)

### Fluxo da pessoa

1. Abre `/interno`. Sem sessão: tela de login (e-mail, senha, "Esqueci minha senha").
2. Entra e vê a **tabela de diagnósticos**.
3. Clica numa linha: abre o **diagnóstico interno**, igual ao de hoje (mesmo layout, guias, checkboxes guardados no navegador). Um botão "Voltar à lista".
4. O link `/interno?id=CODIGO` continua funcionando (abre direto o diagnóstico, depois do login).
5. Botão "Sair" no topo. Administradores veem também "Equipe".

### Tabela

- Colunas: data, código (8 letras), empresa, ramo, cidade, nota geral (0–10), temperatura do lead, status.
- Status em português: Pronto, Processando, Falhou e **Dados expirados** (decisão do assistente: pela retenção publicada em `privacidade.html`, os dados brutos saem em 12 meses e o plano não pode mais ser recalculado; a linha aparece, mas não abre. Primeiros casos só em novembro de 2027).
- Mais recente primeiro; paginação de 50 em 50.
- Busca única por empresa, código ou nome do lead.
- Linha que não está "Pronto" não abre o plano (mostra o status).

### Equipe (só administradores)

- Lista de pessoas: nome, e-mail, papel (administrador ou membro), desde quando.
- Convidar: e-mail, nome e papel. A pessoa recebe um e-mail da Maranata com um link para criar a senha.
- Remover: tira o acesso na hora. Não dá para remover a si mesmo nem o último administrador.
- Membro comum vê a tabela e os diagnósticos, sem a parte de equipe.

### Primeira conta

A primeira administradora é o dono, com o e-mail de contato da Maranata (o mesmo que já recebe as cópias dos relatórios). O assistente cria a conta sem senha e dispara o convite; o dono cria a senha pelo link.

## Como é construído (decisões do assistente, com o motivo)

- **Tudo passa pela Edge Function `raio-x`**, inclusive o login: a página chama a função, e a função fala com o Supabase Auth. Motivo: reaproveita a checagem de origem (só o site pode chamar) e os limites de tentativa que já existem, e a página não precisa de biblioteca nem da chave pública do Supabase.
  - Login: a função troca e-mail e senha por uma sessão (token de acesso + token de renovação) e devolve à página.
  - Renovação: a página pede um token novo à função quando o atual vence.
  - Toda rota interna recebe `Authorization: Bearer <token>`. A função valida o token no Supabase Auth **e** confere se o usuário está ativo na tabela da equipe. Sem as duas coisas, recusa. Isso faz a remoção valer na hora.
- **Tabela da equipe**: `raio_x_equipe` (id do usuário do Auth, e-mail, nome, papel `admin`/`membro`, criado em, convidado por). Mesma proteção das outras: RLS ligado e forçado, sem políticas, permissões de `anon` e `authenticated` revogadas.
- **Cadastro público desligado** na configuração do Auth do projeto. As contas só nascem pelo convite de um administrador.
- **Configuração do Auth pela API de gerenciamento do Supabase** (o assistente tem o token de acesso), mudando só estes campos: `disable_signup: true`, `site_url` e `uri_allow_list` com `https://diagnostico.maranatamarketing.com/interno`, `mailer_otp_exp` de 24 horas (vale para o convite; a recuperação expira em 1 hora pela própria função, que confere a data do pedido) e tamanho mínimo de senha 10. **Não usar `supabase config push`**: o `config.toml` do repositório não tem a seção `[auth]` e voltaria tudo ao padrão. Depois, testar que o cadastro público é recusado.
- O projeto `bbsxehjrfoxbfvhtlvbo` é só do Diagnóstico MK (conferido em 07/12/2026: nenhum usuário no Auth, só as tabelas `raio_x_*` e a função `raio-x`, Site URL ainda no padrão). Mudar a configuração do Auth não afeta outro sistema.
- **E-mails de convite e de recuperação** saem pelo Resend, que o projeto já usa, com o visual dos e-mails atuais. A função gera o link no Supabase Auth e manda pelo Resend. Motivo: o envio padrão do Supabase tem limite de poucas mensagens por hora e remetente genérico.
  - O link leva a `/interno`, que reconhece a chegada por convite ou recuperação e mostra "Criar senha" (senha + confirmação, mínimo 10 caracteres).
  - Pedido de recuperação responde sempre "se o e-mail for da equipe, enviamos o link", para não revelar quem tem conta.
  - Convite válido por 24 horas; recuperação por 1 hora.
- **Limites de tentativa**:
  - login: 5 por minuto por conexão e 20 por hora por e-mail;
  - recuperação: 3 por hora por e-mail;
  - rotas internas: os limites de leitura que já existem.
- **Sessão**: fica guardada no navegador até a pessoa sair ou a renovação falhar. Ao sair, a sessão é encerrada também no Supabase.
- **A chave da equipe deixa de existir**: sai o cabeçalho `x-chave-interna`, o campo "Chave da equipe" e o secret `INTERNO_CHAVE` (apagado depois de o login funcionar).
- **Uma página só** (`interno.html`) com as telas: login, criar senha, tabela, diagnóstico interno e equipe. O diagnóstico interno reaproveita o código de exibição atual sem mudanças de conteúdo.
- **Testes**: o assistente cria uma conta temporária de teste, com senha aleatória gerada na hora, testa login, tabela, abertura do diagnóstico, remoção e bloqueio, e apaga a conta no fim. A conta do dono só recebe o convite.

## Fica a critério de quem constrói

- Nomes exatos das rotas na função e o formato das respostas.
- Detalhes visuais dentro do tema escuro atual: espaçamentos, ícones, estados de carregando e vazio.
- Como a página guarda e renova a sessão, respeitando o que está acima.
- Mensagens de erro, em português simples.
