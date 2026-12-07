# Diagnóstico MK: isca digital da Maranata Marketing

O lead responde um quiz de 14 perguntas, uma por tela, no celular. Leva cerca de 2 minutos:

- **A empresa:** nome, ramo e cidade.
- **Presença online:** link do Perfil no Google (com as opções "Não sei o link" e "Não tenho perfil no Google"), Instagram (com o TikTok como campo opcional na mesma tela) e site.
- **Clientes e momento:** de onde vêm os clientes, quanto investe em marketing, tempo de resposta, objetivo para 90 dias e faturamento.
- **Contato:** nome, WhatsApp (com seletor de país: Brasil já vem marcado, e há mais 42 países com bandeira e código) e e-mail.

Enquanto responde, a pessoa vê o Diagnóstico MK sendo montado:

- um anel de **precisão do diagnóstico** sobe a cada resposta, com um "+7%" que voa até ele;
- os dados viram peças do **dossiê** no topo da tela;
- cada uma das 4 etapas termina com uma tela de conquista que mostra o que foi liberado no relatório;
- antes do contato aparece uma **prévia bloqueada** do relatório, que o lead libera com nome, WhatsApp e e-mail.

Os pesos de cada pergunta no anel ficam no campo `peso` de `PASSOS`, dentro do `index.html`, e somam 100.

Toda a coleta é feita pela **Apify**. Não há IA nem outra API no meio. Com os dados, o sistema monta um **relatório no mesmo formato da auditoria da Maranata**:

- nota geral de 0 a 10;
- números principais;
- "Faça agora" com as 3 ações de maior impacto;
- como o negócio aparece hoje;
- comparação com os concorrentes;
- uma nota por área, com "O que encontramos" e "O que fazer";
- plano de ação completo, com prioridade e prazo.

O lead vê o relatório na tela e baixa o PDF com um toque. O PDF sai com a logo da Maranata e botões de WhatsApp clicáveis.

```
index.html ──POST──► Edge Function "raio-x" ──► Apify: Instagram, TikTok, Google Maps, concorrentes e site
   │                      │ salva o lead no Supabase
   └── GET ?id= (a cada 3,5s) ──► acompanha os robôs → monta o relatório por regras → mostra na tela → "Baixar PDF"
```

## O que tem na pasta

| Arquivo | Para quê |
|---|---|
| `index.html` | Tudo o que o lead vê: capa, quiz, tela de análise, relatório e PDF, além do aviso de cookies e da medição (Google Analytics e Pixel da Meta). A logo já vai embutida. |
| `privacidade.html` | A política de privacidade do Diagnóstico MK (LGPD), no mesmo visual do quiz. O quiz já aponta para ela. |
| `robots.txt`, `sitemap.xml`, `llms.txt` | Descoberta por buscadores e agentes de IA (ChatGPT, Claude, Perplexity, Gemini): libera os robôs na página, bloqueia os relatórios individuais (`?r=`) e resume o Diagnóstico MK para IAs com os termos de busca ("diagnóstico de marketing digital grátis" e semelhantes). Ficam na raiz do domínio. |
| `fontes/` e `bandeiras/` | Fontes e bandeiras usadas pelas páginas. Ficam no seu servidor para nenhum dado do visitante ir para terceiros sem o aceite dos cookies. |
| `logo.png`, `logo-branco.png`, `logo-menu.png` | As logos da Maranata, caso prefira apontar para os arquivos em vez das versões embutidas. |
| `supabase/migrations/20261102000000_raio_x.sql` | Cria a tabela de leads e auditorias e a visão `raio_x_leads`. |
| `supabase/migrations/20261107000000_retencao_privacidade.sql` | Apaga os dados nos prazos da política, todo dia, e cria a função de exclusão a pedido do titular. |
| `supabase/functions/raio-x/index.ts` | O servidor: recebe o quiz, dispara a Apify, acompanha os robôs e salva o relatório. |
| `supabase/functions/raio-x/apify.ts` | Os 5 robôs da Apify, o que cada um recebe e como os dados são organizados. |
| `supabase/functions/raio-x/auditoria.ts` | As regras do relatório: notas, textos, "Faça agora" e plano de ação. |
| `supabase/functions/raio-x/qualificacao.ts` | A temperatura do lead (quente, morno ou frio), só para a sua equipe. |
| `interno.html` | A área da equipe (`/interno`), com login: tabela de todos os diagnósticos, o plano de ação completo de cada um e a gestão da equipe. Não aparece em nenhuma página pública. |
| `supabase/migrations/20261207000000_equipe_login.sql` | Cria a tabela da equipe (`raio_x_equipe`) e a visão `raio_x_lista`, usada pela tabela de diagnósticos. |
| `supabase/functions/raio-x/area_interna.ts`, `equipe.ts` | O login da equipe, a lista de diagnósticos e os convites, com os testes em `equipe_test.ts`. |
| `supabase/functions/raio-x/anotacoes.ts` | Regras das anotações do guia SPIN (campos, tamanho, quem está escrevendo), com testes em `anotacoes_test.ts`. |
| `supabase/functions/raio-x/spin.ts` | Monta o guia SPIN da reunião a partir do diagnóstico e do quiz, sem IA. Os testes ficam em `spin_test.ts`. |
| `supabase/config.toml` | Deixa a função aberta para a página chamar sem login. |

## Os 5 robôs da Apify

| Robô | O que lê | Para quê no relatório |
|---|---|---|
| `apify/instagram-profile-scraper` | Perfil e últimos posts | Frequência, formatos (Reels, carrossel e foto), engajamento, legendas e chamadas, link da bio, bio, conta, fixados, destaques e prova |
| `clockworks/tiktok-profile-scraper` | Perfil e 12 vídeos | Frequência e alcance no TikTok |
| `compass/crawler-google-places` (1) | O negócio e as 20 avaliações mais recentes | Perfil no Google e avaliações |
| `compass/crawler-google-places` (2) | Busca "ramo + cidade" | Posição no Maps e tabela de concorrentes |
| `apify/cheerio-scraper` | Até 8 páginas do site | HTTPS, versão para celular, WhatsApp, agendamento, descrição para o Google, medição e depoimentos |

O link do Google aceita link do Maps (completo, `maps.app.goo.gl` ou `g.page`), que é lido direto, e link de busca do Google, do qual usamos o nome exato da empresa. Sem link, o robô procura pelo nome e pela cidade.

Se o lead não informar o site, o sistema procura o link no Perfil do Google e na bio do Instagram e manda a Apify ler esse endereço. Se o link for um agregador (Linktree e parecidos) ou o próprio WhatsApp, o relatório registra que o negócio não tem site próprio.

## Passo a passo para publicar

### 1. Contas

- **Apify** (apify.com): crie a conta e copie o token em *Settings → API & Integrations*. O plano gratuito dá US$ 5 por mês em créditos.
- **Supabase** (supabase.com): crie um projeto na região **South America (São Paulo)**. Assim os dados ficam no Brasil e a política não precisa tratar a hospedagem como transferência internacional.

### 2. Criar a tabela

No Supabase, abra *SQL Editor → New query*, cole todo o arquivo `supabase/migrations/20261102000000_raio_x.sql` e clique em **Run**. Depois faça o mesmo com `supabase/migrations/20261107000000_retencao_privacidade.sql`, que agenda a limpeza automática dos dados.

### 3. Publicar a função

Dentro desta pasta, no terminal:

```bash
npx supabase login
npx supabase link --project-ref SEU-PROJETO
npx supabase functions deploy raio-x --no-verify-jwt
```

Se preferir o painel: em *Edge Functions → Deploy a new function → Via Editor*, crie a função `raio-x` com os 4 arquivos `.ts` (`index.ts`, `apify.ts`, `auditoria.ts` e `qualificacao.ts`). Sem o `qualificacao.ts` a função não publica. Depois, em *Details*, desligue **Enforce JWT verification**.

### 4. Cadastrar os segredos

Em *Edge Functions → Secrets* (ou com `npx supabase secrets set NOME=valor`):

| Segredo | Obrigatório | Valor |
|---|---|---|
| `APIFY_TOKEN` | Sim | Seu token da Apify |
| `MARANATA_WHATSAPP` | Não | WhatsApp que recebe os leads pelos botões do relatório. Padrão: `5514988145337` |
| `MARANATA_SITE` | Não | Site do botão "Conhecer a Maranata". Padrão: `https://maranatamarketing.com` |
| `ALLOWED_ORIGIN` | Não | Domínio da página, por exemplo `https://maranatamarketing.com` |
| `PAGINA_URL` | Recomendado | Endereço da página, por exemplo `https://maranatamarketing.com/raio-x/`. Serve para montar o link do relatório de cada lead |
| `RESEND_API_KEY` | Recomendado | Chave do Resend (resend.com, tem plano gratuito). Com ela, o lead recebe o link do relatório por e-mail assim que fica pronto |
| `EMAIL_REMETENTE` | Com o Resend | Remetente do e-mail, com domínio verificado no Resend. Padrão: `Maranata Marketing <raio-x@maranatamarketing.com>` |
| `LEAD_WEBHOOK_URL` | Recomendado | Webhook (n8n, Make, Zapier ou CRM) que recebe os eventos `lead_novo` e `raio_x_pronto`; veja "Como o lead chega até você" |
| `APIFY_MAX_USD_POR_ROBO` | Não | Teto de gasto de cada robô por Diagnóstico MK. Padrão: `0.15` |
| `LIMITE_POR_WHATSAPP_DIA` / `LIMITE_POR_IP_DIA` | Não | Proteção contra abuso. Padrão: 3 e 8 por dia |

### 5. Configurar a página

No `index.html`, procure o bloco `CONFIGURAÇÃO` e troque:

- `API_URL` por `https://SEU-PROJETO.supabase.co/functions/v1/raio-x`;
- `WHATSAPP` pelo mesmo número do passo 4;
- `PRIVACIDADE_URL` pela sua política de privacidade, que é exigência da LGPD;
- `LOGO`, só se quiser trocar a logo: use `"logo.png"` ou outra URL. Por padrão ela já vai embutida.

Ainda no `index.html`, dentro do `CONFIG`:

- `OFERTA`: o texto da oferta que aparece no relatório, no PDF e no botão fixo. O padrão é a revisão gratuita de 15 minutos.
- `DEPOIMENTOS`: depoimentos reais de clientes, com autorização. Enquanto a lista estiver vazia, nada aparece na capa.
- `CREDENCIAL`: a frase de credibilidade embaixo do subtítulo ("5,0 ★ no Google e +200 empresas atendidas pela Maranata"). Mantenha os números atualizados e verdadeiros.
- `PROVA_MINIMO`: a capa só mostra "N empresas já fizeram o Diagnóstico MK" depois desse número de relatórios concluídos. O padrão é 30.

### 6. Colocar no ar e testar

1. Suba o `index.html`, o `privacidade.html` e as pastas `fontes/` e `bandeiras/` juntos, na mesma pasta, por exemplo em `maranatamarketing.com/raio-x/`.
   Suba também o `og-raio-x.png` (a imagem que aparece quando o link é compartilhado no WhatsApp e no Instagram) e, no topo do `index.html`, troque o endereço da tag `og:image` pelo endereço real dela.
2. Abra `.../raio-x/?demo=1` para fazer o quiz completo com dados fictícios.
3. Abra `.../raio-x/?demo=resultado` para ver direto o relatório e testar o **Baixar PDF**.
4. Faça um Diagnóstico MK real da própria Maranata e de 2 ou 3 clientes. Confira as notas e o custo no painel da Apify.

## Como o lead chega até você

1. **Na hora do cadastro**, o webhook recebe o evento `lead_novo` com nome, WhatsApp, respostas e link do relatório. Ligue isso a um aviso no seu WhatsApp ou CRM: quem é chamado nos primeiros minutos fecha muito mais.
2. **Quando o relatório fica pronto**, chega o evento `raio_x_pronto`, que traz também:
   - a nota e as 3 ações do "Faça agora";
   - a **temperatura** (quente, morno ou frio) e os motivos;
   - um `whatsapp_link` com uma mensagem pronta para a sua equipe abrir a conversa.
3. **O lead recebe o link** por e-mail (se o Resend estiver configurado). Durante a análise, a página também oferece "Receber o relatório no WhatsApp": esse botão abre uma conversa com a Maranata já com o link, então é o próprio lead que inicia o contato.

O relatório fica pronto mesmo que a pessoa feche a página. Cada robô da Apify avisa a função quando termina, e a função monta o relatório, manda o e-mail e dispara o webhook. Não é preciso configurar nada para isso: a função usa o próprio endereço no Supabase. Se ela estiver atrás de outro domínio, cadastre esse endereço no segredo `FUNCAO_URL`.

O link do relatório é `PAGINA_URL?r=<id>` e abre o relatório completo, com o PDF, em qualquer aparelho.

### A área da equipe (`/interno`)

- **Entrar:** cada pessoa tem o próprio e-mail e senha. Não existe cadastro aberto: só entra quem foi convidado.
- **Diagnósticos:** a tabela mostra todos, do mais recente ao mais antigo, com busca por empresa, código, cidade ou nome do lead. Clicar num diagnóstico "Pronto" abre o plano de ação completo, com o guia de cada ação. O link `/interno?id=CODIGO` abre direto um diagnóstico.
- **Guia da reunião (SPIN):** botão no topo do plano. Monta o roteiro de 30 minutos com:
  - ficha rápida, achados e tese provável;
  - perguntas de Situação, Problema, Implicação e Necessidade;
  - a conta da implicação;
  - objeções, fechamento, regras de ética do conselho e espaço para anotações.

  Tudo sai do que o diagnóstico e o quiz coletaram. O que eles não sabem, como o valor médio de um cliente e quantos clientes ele atende, fica em branco (`___`) para preencher na reunião. O guia pode ser impresso ou salvo em PDF. O link direto é `/interno?id=CODIGO&guia=spin`.
- **Anotações do guia:** as respostas da tabela de anotações e o campo Observações são salvos no banco, na tabela `raio_x_anotacoes`, e qualquer pessoa da equipe vê o que foi escrito.
  - **Ao mesmo tempo:** cada caixa salva sozinha e a tela busca o que os outros escreveram a cada 2 segundos.
  - **Trava:** enquanto alguém escreve numa caixa, só essa caixa fica travada para os outros, que veem "Fulano está escrevendo…". Se a página fechar, a trava some em 20 segundos.
  - **Impressão:** as anotações saem no PDF.
  - **Exclusão:** quando o diagnóstico é apagado, as anotações vão junto.

  A tabela e a função `raio_x_anotar` são criadas pela migração `20261208000000_anotacoes_spin.sql`.
- **Equipe** (só administradores): convidar pelo e-mail, como membro ou administrador, e remover. A pessoa recebe um e-mail com um link para criar a própria senha, que vale por 24 horas. Quem é removido perde o acesso na hora.
- **Esqueci minha senha:** manda um link que vale por 1 hora.
- **Segredo opcional:** `PAGINA_INTERNA`, o endereço da área (padrão: `https://diagnostico.maranatamarketing.com/interno`). Se mudar, atualize também o Site URL e os Redirect URLs em Authentication, no Supabase.
- **Primeira conta:** com a equipe vazia, `POST /raio-x?equipe=iniciar` convida como administrador o e-mail do segredo `EMAIL_COPIA`. Depois que existe alguém na equipe, essa rota não faz mais nada.

### A temperatura do lead

A visão `raio_x_leads` mostra a temperatura, os pontos e os motivos de cada lead. Os pontos vêm de:

- **faturamento:** até 4 pontos;
- **investimento em marketing:** até 3 pontos;
- **objetivo:** 1 ponto para "mais clientes" ou "vender mais por cliente";
- **dores visíveis no diagnóstico:** 1 ponto cada para nota abaixo de 6, sem site, demora para responder, poucas avaliações ou fora do Maps.

Com 7 pontos ou mais o lead é quente, de 4 a 6 é morno, e abaixo disso é frio. Quem fatura até R$ 10 mil e não investe nada não passa de morno. As regras estão em `qualificacao.ts`, e o lead nunca vê essa parte.

## O PDF

O botão **Baixar PDF** abre a impressão do celular ou do computador, já no formato A4 e com o nome do arquivo pronto (por exemplo, `Diagnóstico MK Barbearia Sr. João 05-11-2026`). No celular, basta escolher **Salvar como PDF**.

O que o PDF leva:

- a logo da Maranata no topo e no fechamento;
- a oferta (por padrão, a revisão gratuita de 15 minutos) com botão de WhatsApp logo depois do "Faça agora";
- um bloco final com a mesma oferta, "Conhecer a Maranata", o telefone e o site;
- a numeração das páginas e o rodapé "Diagnóstico MK · Maranata Marketing".

Os botões continuam clicáveis dentro do PDF. A mensagem do WhatsApp já sai pronta, com o código, a nota e a primeira ação, por exemplo: "Fiz o Diagnóstico MK da Barbearia Sr. João (código 4F2A91C0) e tirei 5,1 de 10. Quero agendar a revisão gratuita de 15 minutos, começando por: criar um site próprio…".

O arquivo `Diagnóstico MK exemplo Barbearia Sr Joao.pdf`, enviado junto, mostra como fica.

## Medição: Google Analytics, Pixel da Meta e aviso de cookies

No topo do `index.html` fica o bloco `window.MEDICAO`, já com os IDs da Maranata, lidos do site maranatamarketing.com em 01/12/2026:

| Campo | Valor | O que é |
|---|---|---|
| `PIXEL_ID` | `1406737806671591` | Pixel da Meta (Facebook e Instagram) |
| `GA4_ID` | `G-LQLS2G3FFL` | Google Analytics 4, carregado direto (gtag.js) |
| `GTM_ID` | vazio | Google Tag Manager. O site da Maranata não tem contêiner hoje |
| `VALIDADE_DIAS` | `365` | Por quanto tempo vale a escolha de cookies |

**Como funciona:**

- O aviso de cookies aparece na primeira visita, com "Recusar" e "Aceitar" do mesmo tamanho. Na capa ele fica embaixo. No quiz, na análise e no relatório vira uma faixa pequena no topo, para não cobrir o botão "Continuar". A escolha vale 12 meses.
- **Nada do Google ou da Meta carrega antes do "Aceitar".** Se a pessoa recusa, nada é enviado.
- Com o aceite, o GA4 e o Pixel carregam, e o e-mail e o WhatsApp de quem envia o quiz vão criptografados (SHA-256) para o Google (`user_data`) e para a Meta (correspondência avançada). Isso melhora a atribuição dos anúncios.
- O modo demonstração (`?demo=...`) não mede nada, para não sujar os números.
- Com todos os campos vazios, a página volta a não carregar nada de fora e o aviso não aparece.

**Eventos medidos (10):**

| Evento (GA4) | Pixel da Meta | Quando |
|---|---|---|
| `quiz_inicio` | `RaioXInicio` (personalizado) | Toque em "Fazer meu diagnóstico grátis" ou "Continuar meu diagnóstico" (`retomada`) |
| `quiz_etapa` | não | Cada pergunta exibida (`etapa`, `numero`), uma vez por pergunta. Mostra onde as pessoas desistem |
| `quiz_marco` | `RaioXEtapa` (personalizado) | Telas "Etapa 1, 2 e 3 de 4 concluída" (`marco`) |
| `generate_lead` | `Lead` (padrão) | Quiz enviado com sucesso (`segmento`, `cidade`, `faturamento`, `investimento`) |
| `quiz_erro_envio` | não | O servidor recusou o envio (`motivo`) |
| `raiox_pronto` | `RaioXPronto` (personalizado) | Relatório aberto na tela (`nota`, `faixa`) |
| `raiox_erro` | não | Tela "O Diagnóstico MK não foi concluído" |
| `whatsapp_clique` | `Contact` (padrão) | Qualquer botão de WhatsApp da página (`local`) |
| `pdf_baixar` | não | Toque em "Baixar PDF" |
| `compartilhar` | não | Toque em compartilhar |
| `exemplo_abrir` | não | Toque em "Relatório de exemplo" na capa |

**O que configurar nas contas:**

1. **GA4:** em *Administrador → Eventos*, marque `generate_lead` como **evento principal** (conversão). Em *Administrador → Coleta e retenção de dados*, deixe a retenção em 14 meses, como diz a política.
2. **Google Ads:** se a conta do Ads estiver vinculada ao GA4, importe `generate_lead` como conversão.
3. **Meta:** no Gerenciador de Eventos, use `Lead` como evento de otimização das campanhas do Diagnóstico MK. Ative a **correspondência avançada manual**, porque a página já envia e-mail e telefone criptografados.
4. **Domínio:** confirme que o domínio onde o Diagnóstico MK vai ficar está verificado no Gerenciador de Negócios da Meta.

**Se um dia criar um Google Tag Manager:** preencha `GTM_ID` e coloque o GA4 e o Pixel dentro do contêiner. Nesse caso, apague `GA4_ID` e `PIXEL_ID` no `index.html`, senão cada evento conta duas vezes. A página manda para o `dataLayer` os mesmos eventos com o prefixo `raiox_` (por exemplo, `raiox_lead_enviado`), com os dados em `raiox`, e os contatos criptografados em `raiox_user_data`. O GTM também só carrega depois do "Aceitar".

**Se mudar a medição** (outra ferramenta, novos eventos ou enviar mais dados), atualize a seção 10 da política e a versão no topo dela.

## Como as notas são dadas

Tudo está em `auditoria.ts`. São regras fixas, então os mesmos dados sempre geram o mesmo relatório. Cada área recebe uma nota de 0 a 10:

- **Bom:** 8 a 10.
- **Razoável:** 6 a 7.
- **Atenção:** 4 a 5.
- **Ruim:** abaixo de 4.

As áreas avaliadas são:

- **Instagram:** frequência, mix de formatos, engajamento, legendas e chamadas, link da bio, nome e bio, conta e contato, posts fixados, destaques e prova e resultados.
- **Google:** perfil, avaliações e posição no Maps.
- **Site e conexão entre os canais:** se Instagram, Google e site levam uns aos outros e ao WhatsApp.
- **TikTok e atendimento:** o atendimento vem das respostas do quiz (origem dos clientes, investimento e tempo de resposta) e do agendamento online encontrado no site ou na bio.

A nota geral é a média ponderada das áreas. Google, avaliações e site pesam mais, porque é o que a Maranata vende.

Cada problema encontrado gera uma ação com prioridade (Alta ou Média), prazo (Hoje, Esta semana, 7 dias, 15 dias ou Mensal) e um peso de impacto. O "Faça agora" mostra as 3 primeiras ações. O plano completo mostra até 14.

Para mudar um texto, um peso ou um prazo, edite `auditoria.ts` e publique a função de novo.

## Custos

São 5 robôs da Apify por Diagnóstico MK: Instagram, TikTok (só se informado), Google, concorrentes e site. Pelas tabelas públicas dos robôs, o custo fica em centavos de dólar por Diagnóstico MK, e o teto de cada robô é o `APIFY_MAX_USD_POR_ROBO`. **Confira o valor real no painel da Apify depois dos primeiros testes**, porque os preços mudam. O plano gratuito do Supabase basta para começar.

## Privacidade e LGPD

A política fica em `privacidade.html` e descreve exatamente o que o sistema faz. Se mudar o sistema, mude a política (e a versão e a data no topo dela).

**Antes de publicar, preencha os campos marcados em amarelo na política:**

- CNPJ e endereço da empresa (seção 1);
- nome do encarregado (DPO), ou apague a linha se a Maranata for agente de pequeno porte e usar só o canal de privacidade;
- país da hospedagem (seção 8): se o projeto do Supabase estiver em São Paulo, troque por "Brasil (região São Paulo)" e "Não há transferência internacional".

**O que já está implementado para a política valer:**

- RLS ligado e nenhuma permissão pública na tabela: só a função lê e grava.
- Das avaliações do Google, guardamos só números e datas, nunca o nome ou o texto de quem avaliou.
- Assim que o relatório fica pronto, a função pede ao fornecedor de coleta para apagar as cópias temporárias.
- Limpeza automática diária (`raio_x_aplicar_retencao`): IP e navegador saem em 6 meses (Marco Civil, art. 15), dados brutos em 12 meses e o Diagnóstico MK inteiro em 24 meses, exceto de quem virou cliente (`etapa_comercial = 'cliente'`).
- Fontes e bandeiras hospedadas junto com a página, e Google Analytics e Pixel da Meta só depois do "Aceitar" no aviso de cookies: sem o aceite, abrir o Diagnóstico MK não envia nada a terceiros.
- Botão "Mudar minha escolha de cookies" na política (seção 10), que apaga a escolha e os cookies de medição daquele navegador.
- Caixa de autorização com texto que avisa que ela é necessária para liberar o relatório (art. 9º, § 3º, da LGPD) e link para a política.

**O que a equipe precisa cumprir, porque a política promete:**

- Responder pedidos de titulares em até 15 dias. Para apagar uma pessoa: `select public.raio_x_excluir_titular('email@dela.com', null);` ou com o WhatsApp no segundo campo.
- Parar de falar com quem responder **"PARAR"** no WhatsApp e apagar os dados de contato em até 15 dias.
- Ter contrato com cláusulas-padrão da ANPD (Resolução CD/ANPD nº 19/2024) com os fornecedores fora do Brasil e da União Europeia, como o serviço de e-mail. A coleta automatizada usa empresa europeia, coberta pela decisão de adequação da Resolução CD/ANPD nº 32/2026, mas os servidores dela também ficam nos Estados Unidos.
- Avisar a ANPD e os titulares em até 3 dias úteis se houver incidente de segurança com risco relevante (Resolução CD/ANPD nº 15/2024).
- A política está na versão 1.1, que já cobre o Google Analytics e o Pixel da Meta. Antes de colocar outra ferramenta de medição ou anúncio, atualize a política.
- Ter aceitado os termos de tratamento de dados do Google Analytics e os Termos de Ferramentas de Negócios da Meta nas contas da Maranata.
- Usar os dados coletados só para o diagnóstico, não para montar listas de contatos.

## Limitações

- **Google com nome genérico:** quando o nome do negócio é comum, o Google pode trazer o negócio errado. O relatório avisa quando o nome encontrado não bate com o informado.
- **Dados que a Apify não alcança:** alcance, salvamentos, compartilhamentos e stories ficam só no Instagram Insights e não entram no relatório.
- **Site:** a leitura não executa JavaScript. Sites que montam tudo só no navegador podem esconder o botão de WhatsApp da análise.
- **Robôs que falham ou demoram:** se um robô falhar ou passar de 5 minutos, aquela área fica de fora da nota e o relatório avisa.
