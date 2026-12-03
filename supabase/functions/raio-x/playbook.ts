// Guia completo de cada ação do plano (USO INTERNO da Maranata, nunca vai para o lead).
// Para cada ação: objetivo, passo a passo, ferramentas, meta, tempo e cuidados. Os textos usam os números do
// próprio diagnóstico e respeitam as regras da profissão (quando o ramo tem conselho de classe).
import type { Etica } from "./auditoria.ts";

export type Guia = { objetivo: string; passos: string[]; secoes?: { titulo: string; passos: string[] }[]; ferramentas?: string[]; meta: string; tempo: string; cuidados?: string[] };
type Ctx = { negocio: string; segmento: string; cidade: string };

const fmt = (n: unknown) => (n === null || n === undefined || Number.isNaN(Number(n)) ? "–" : Number(n).toLocaleString("pt-BR"));
const cid = (c: string) => c.split(/[-,/]/)[0].trim();

export function guiaDaAcao(titulo: string, ctx: Ctx, d: any, et: Etica | null): Guia | null {
  const g = d?.google ?? {}, ig = d?.instagram ?? {}, s = d?.site ?? {}, c = d?.concorrentes ?? {};
  const concs: any[] = Array.isArray(c.concorrentes) ? c.concorrentes : [];
  const mediaConc = concs.length ? Math.round(concs.reduce((a, x) => a + (Number(x.avaliacoes) || 0), 0) / concs.length) : null;
  const lider = concs[0];
  const ramo = ctx.segmento.toLowerCase(), cidade = cid(ctx.cidade);
  const quem = et ? (et.quem === "tutor" ? "tutores" : et.quem === "usuário" ? "usuários" : `${et.quem}s`) : "clientes";
  const etica = et ? [`${et.profissao}: siga o ${et.norma}.`, et.extra] : [];
  const reg = et?.obrig ? `Inclua o que a norma exige: ${et.obrig}.` : et ? `Inclua o número de registro (${et.registro}) como boa prática.` : "";
  const ctaTexto = !et || et.cta === "livre" ? `"Agende pelo link da bio" ou "Chame no WhatsApp"` : et.cta === "condicionado" ? `"Agende pelo link da bio" (sem urgência nem promoção)` : `apenas o canal de contato, de forma informativa (ex.: "Atendimento pelo WhatsApp no link da bio")`;
  const t = titulo;

  // ======================= INSTAGRAM =======================
  if (/^Criar o Instagram profissional/.test(t)) return {
    objetivo: `Ter um perfil profissional de ${ctx.negocio} que apareça na busca do Instagram por "${ramo}" em ${cidade} e leve direto ao WhatsApp.`,
    passos: [
      `Criar a conta com um @ curto e fácil (ex.: o nome da empresa + cidade, se o nome puro estiver ocupado).`,
      `Configurações > Tipo de conta > Mudar para conta profissional > Empresa. Escolher a categoria "${ctx.segmento}".`,
      `Nome do perfil (campo que entra na busca): "${ctx.negocio} | ${ctx.segmento} em ${cidade}".`,
      `Bio em 3 linhas: o que faz e para quem; bairro/cidade; chamada com ${ctaTexto}. ${reg}`.trim(),
      `Link da bio: wa.me/55DDDNÚMERO?text=Olá! Vim pelo Instagram (ou o link da agenda online).`,
      `Ativar os botões de contato (WhatsApp, ligar, endereço) em Editar perfil > Opções de contato.`,
      `Publicar 6 posts antes de divulgar: apresentação, 2 serviços, bastidores, dúvidas frequentes e localização.`,
      `Criar 3 destaques iniciais e fixar os 3 melhores posts.`,
    ],
    ferramentas: ["Instagram (app)", "Canva para capas e destaques", "Gerador de link de WhatsApp (wa.me)"],
    meta: "Perfil completo e 6 posts publicados em 7 dias; primeiras mensagens pelo link da bio na semana seguinte.",
    tempo: "3 a 4 horas de configuração + produção dos 6 posts.",
    cuidados: etica.length ? etica : undefined,
  };
  if (/^Deixar o Instagram público/.test(t)) return {
    objetivo: "Tornar o perfil visível para quem ainda não segue, que é justamente o cliente novo.",
    passos: [
      "Configurações > Privacidade da conta > desligar \"Conta privada\".",
      "Configurações > Tipo de conta > Mudar para conta profissional > Empresa, com a categoria certa.",
      "Revisar os posts antigos e arquivar o que for pessoal ou fora do padrão da empresa.",
      "Conferir nome, bio e link (ver ações de bio e link, se estiverem no plano).",
    ],
    ferramentas: ["Instagram (app)"],
    meta: "Perfil público hoje; aumento de visitas ao perfil já na primeira semana (Painel profissional > Insights).",
    tempo: "20 minutos.",
  };
  if (/^Postar 3 vezes por semana/.test(t)) return {
    objetivo: `Sair de ${fmt(ig.posts_30d)} posts nos últimos 30 dias para cerca de 12 por mês, com dias fixos.`,
    passos: [
      "Escolher 3 dias fixos (ex.: segunda, quarta e sexta) e o melhor horário (Insights > Seguidores > Horários mais ativos).",
      `Montar o calendário do mês com 4 temas que se repetem: 1) serviço em destaque, 2) bastidores/equipe, 3) dúvida frequente de quem procura ${ramo}, 4) ${et && et.depo === "vedado" ? "conteúdo educativo" : "prova (resultado ou depoimento autorizado)"}.`,
      "Gravar e produzir tudo num único dia do mês (fotos, Reels e textos).",
      "Agendar os posts pelo Meta Business Suite para não depender de lembrar.",
      "No fim do mês, olhar os 3 posts com mais alcance e repetir o formato no mês seguinte.",
    ],
    ferramentas: ["Meta Business Suite (agendamento)", "Canva", "Planilha ou Trello para o calendário"],
    meta: "12 posts por mês, nenhuma semana sem post.",
    tempo: "1 dia de produção por mês + 15 minutos por semana para conferir.",
    cuidados: etica.length ? etica : undefined,
  };
  if (/^Publicar 2 Reels/.test(t)) return {
    objetivo: `Aumentar o alcance para quem ainda não segue: hoje ${fmt(ig.reels)} dos ${fmt(ig.posts_analisados)} posts recentes ${Number(ig.reels) === 1 ? "é Reels" : "são Reels"}${ig.media_views_reels ? `, com média de ${fmt(ig.media_views_reels)} reproduções` : ""}.`,
    passos: [
      "Formato: vertical, até 30 segundos, com rosto e legenda escrita na tela.",
      "Gancho nos 2 primeiros segundos: diga o assunto de cara (ex.: \"3 erros que…\", \"Quanto tempo leva…\", \"Você sabia que…\").",
      `Roteiro em 3 partes: gancho, explicação em 3 pontos curtos, chamada final (${ctaTexto}).`,
      "Usar áudio original ou em alta, e capa com o título legível (aparece no grid).",
      "Gravar 8 Reels de uma vez no dia de produção e soltar 2 por semana.",
      "Responder todos os comentários nas primeiras horas: isso aumenta a entrega.",
    ],
    ferramentas: ["CapCut ou Edits (legendas automáticas)", "Celular com tripé e boa luz", "Instagram"],
    meta: "8 Reels por mês; média de reproduções acima do número de seguidores em 60 dias.",
    tempo: "Meio dia de gravação por mês + 20 minutos por Reels na edição.",
    cuidados: et ? [...etica, `Nada de promessa de resultado nem exposição de ${quem}.`] : undefined,
  };
  if (/^Fixar o Reels mais visto/.test(t)) return {
    objetivo: "Usar o conteúdo que já provou alcance como vitrine para quem visita o perfil.",
    passos: [
      `Abrir o Reels mais visto${ig.reels_mais_visto?.legenda ? ` ("${ig.reels_mais_visto.legenda}")` : ""} > três pontinhos > Fixar no perfil.`,
      "Conferir se a capa tem título legível; se não, trocar a capa em Editar > Editar capa.",
      "Revisar a legenda e incluir a chamada para o contato no fim.",
    ],
    ferramentas: ["Instagram (app)"],
    meta: "Reels fixado hoje; acompanhar visitas ao perfil e cliques no link por 30 dias.",
    tempo: "10 minutos.",
  };
  if (/^Puxar conversa nos posts|^Gerar conversa com conteúdo educativo/.test(t)) {
    const educ = !!et && et.cta !== "livre";
    return {
      objetivo: `Subir o engajamento (hoje ${fmt(ig.media_interacoes)} interações por post e ${fmt(ig.posts_sem_comentario)} dos últimos ${fmt(ig.posts_media_considerados)} sem comentário).`,
      passos: educ ? [
        "Terminar 1 de cada 3 posts com uma pergunta aberta sobre o tema (ex.: \"Qual a sua maior dúvida sobre…?\").",
        "Usar caixinha de perguntas nos stories 1 vez por semana e responder as melhores em um post ou Reels (sem identificar quem perguntou).",
        "Enquetes simples nos stories (\"Você já…? Sim / Não\") para aquecer a conta.",
        "Responder todos os comentários nas primeiras horas, sem dar orientação individual pelos comentários.",
        "Não usar \"comente QUERO\", sorteio, brinde ou promoção.",
      ] : [
        "Em 1 de cada 3 posts, terminar com uma pergunta simples ou com \"Comente QUERO que eu te mando no direct\".",
        "Responder cada comentário na primeira hora e, quando alguém comentar QUERO, mandar o direct com a informação e o link do WhatsApp.",
        "Caixinha de perguntas nos stories 1 vez por semana; transformar as respostas em post.",
        "Enquetes e \"arraste para o lado\" nos stories para gerar toque diário.",
        "Voltar aos Reels (ver ação de Reels): é o formato que mais gera comentário de quem não segue.",
      ],
      ferramentas: ["Instagram (stories, caixinha, enquete)", "Respostas rápidas do Instagram"],
      meta: "Nenhum post sem comentário e engajamento acima de 1,5% dos seguidores em 60 dias.",
      tempo: "15 minutos por dia para responder.",
      cuidados: et ? etica : undefined,
    };
  }
  if (/^Colocar uma chamada para ação|^Colocar uma chamada discreta|^Fechar a legenda com o canal de contato/.test(t)) return {
    objetivo: `Fazer cada post dizer ao cliente o que fazer depois (hoje só ${fmt(ig.posts_com_cta)} dos ${fmt(ig.posts_analisados)} posts fazem isso).`,
    passos: [
      "Estrutura da legenda: 1ª linha com o assunto (é o que aparece antes do \"mais\"), 2 a 4 linhas de conteúdo, 1 linha final com a chamada.",
      `Chamada final, uma só por post: ${ctaTexto}.`,
      "Criar 5 variações da chamada e alternar, para não ficar repetitivo.",
      "Usar no máximo 5 hashtags, específicas (ramo + cidade), em vez de 20 genéricas.",
      "Revisar as legendas dos 3 posts fixados com o mesmo padrão.",
    ],
    ferramentas: ["Bloco de notas com as 5 chamadas prontas", "Instagram"],
    meta: "100% dos posts com chamada no final a partir desta semana.",
    tempo: "2 minutos a mais por post.",
    cuidados: et ? etica : undefined,
  };
  if (/^Colocar um link direto para o WhatsApp na bio/.test(t)) return {
    objetivo: "Dar um caminho de um toque entre quem gostou do perfil e a conversa no WhatsApp.",
    passos: [
      "Montar o link: https://wa.me/55DDDNÚMERO?text=Olá!%20Vim%20pelo%20Instagram (sem espaços, só números no telefone).",
      "Editar perfil > Links > Adicionar link externo > colar o link e dar o título \"Fale no WhatsApp\" ou \"Agende seu horário\".",
      "Testar no celular de outra pessoa: o link deve abrir a conversa já com a mensagem pronta.",
      "No WhatsApp Business, criar uma resposta rápida para essa mensagem (ver ação de resposta automática).",
    ],
    ferramentas: ["Instagram", "WhatsApp Business"],
    meta: "Link no ar hoje; medir quantas conversas começam com \"Vim pelo Instagram\" por semana.",
    tempo: "15 minutos.",
  };
  if (/^Trocar o agregador de links/.test(t)) return {
    objetivo: `Tirar o clique a mais do agregador (${ig.link_bio || "link atual"}) entre o interesse e o contato.`,
    passos: [
      "Ver no agregador qual link recebe mais cliques (quase sempre o WhatsApp).",
      "Trocar o link da bio pelo link direto do WhatsApp com mensagem pronta (wa.me) ou pela agenda online.",
      "Se precisar de mais links, usar o recurso nativo do Instagram (até 5 links na bio) em vez do agregador.",
      "Atualizar o título do link para a ação (\"Agende seu horário\").",
    ],
    ferramentas: ["Instagram", "wa.me"],
    meta: "Mais conversas por semana vindas do Instagram nos 30 dias seguintes.",
    tempo: "15 minutos.",
  };
  if (/^Reescrever nome e bio/.test(t)) return {
    objetivo: `Ser encontrado na busca do Instagram por "${ramo}" e deixar claro, em 3 segundos, o que a empresa faz.`,
    passos: [
      `Campo Nome (é pesquisável): "${ctx.negocio} | ${ctx.segmento} em ${cidade}".`,
      "Linha 1 da bio: o que faz e para quem (ex.: \"Cortes masculinos e barba para quem não tem tempo a perder\").",
      `Linha 2: bairro e cidade (${cidade}), e horário se fizer sentido.`,
      `Linha 3: ${ctaTexto} ↓`,
      reg || "Conferir se a categoria do perfil está certa (Editar perfil > Categoria).",
    ].filter(Boolean),
    ferramentas: ["Instagram"],
    meta: "Bio nova hoje; aparecer na busca do Instagram por ramo + cidade em até 30 dias.",
    tempo: "30 minutos.",
    cuidados: et ? etica : undefined,
  };
  if (/^Mudar o Instagram para conta profissional/.test(t)) return {
    objetivo: "Liberar botões de contato, categoria e as estatísticas de alcance.",
    passos: [
      "Configurações > Tipo de conta e ferramentas > Mudar para conta profissional > Empresa.",
      `Escolher a categoria mais próxima de "${ctx.segmento}" e exibir a categoria no perfil.`,
      "Opções de contato: adicionar WhatsApp, telefone e endereço.",
      "Conectar à página do Facebook (necessário para anúncios e agendamento de posts).",
    ],
    ferramentas: ["Instagram", "Meta Business Suite"],
    meta: "Conta profissional hoje; acompanhar o Painel profissional toda semana.",
    tempo: "15 minutos.",
  };
  if (/^Fixar 3 posts/.test(t)) return {
    objetivo: "Transformar o topo do perfil em vitrine para quem chega pela primeira vez.",
    passos: et && et.depo === "vedado" ? [
      "Post 1, apresentação: quem é o profissional, formação e registro, e o tipo de atendimento.",
      "Post 2, como funciona o atendimento: primeira consulta, duração, presencial/online, como agendar.",
      "Post 3, o conteúdo educativo com mais alcance do perfil.",
      "Fixar os 3 (três pontinhos > Fixar no perfil) e conferir se as capas estão legíveis.",
    ] : [
      `Post 1, apresentação: quem é ${ctx.negocio}, o que faz, para quem e onde fica.`,
      `Post 2, prova: um resultado ou depoimento de cliente${et ? ", com autorização por escrito e dentro da norma" : " (com autorização)"}.`,
      "Post 3, o Reels com mais alcance do perfil.",
      "Fixar os 3 (três pontinhos > Fixar no perfil) e conferir se as capas estão legíveis.",
    ],
    ferramentas: ["Instagram", "Canva"],
    meta: "3 posts fixados nesta semana.",
    tempo: "1 a 2 horas, se precisar produzir algum dos posts.",
    cuidados: et ? etica : undefined,
  };
  if (/^Criar os destaques/.test(t)) return {
    objetivo: "Responder as dúvidas antes da conversa e deixar os stories bons visíveis para sempre.",
    passos: [
      `Destaques sugeridos: ${et && et.depo === "vedado" ? "Sobre mim, Dúvidas frequentes, Como funciona o atendimento, Onde fica" : et && et.preco !== "livre" ? "Serviços, Resultados (com autorização), Depoimentos (com autorização), Como agendar, Onde fica" : "Serviços e preços, Resultados, Depoimentos, Como agendar, Onde fica"}.`,
      "Publicar 2 a 4 stories de cada tema e adicionar cada um ao destaque correspondente.",
      "Fazer capas iguais no Canva (mesma cor e ícone simples) para o perfil ficar organizado.",
      "Revisar os destaques a cada 3 meses e tirar o que ficou desatualizado.",
    ],
    ferramentas: ["Instagram", "Canva (capas de destaque)"],
    meta: "Pelo menos 4 destaques em 15 dias.",
    tempo: "2 a 3 horas.",
    cuidados: et ? etica : undefined,
  };
  if (/^Publicar 1 resultado ou depoimento/.test(t)) return {
    objetivo: "Mostrar prova de que o serviço funciona: é o que convence quem ainda não conhece.",
    passos: [
      `Montar um termo simples de autorização de uso de imagem e depoimento e pedir assinatura ${et ? "(obrigatório pela norma)" : "do cliente"}.`,
      "Escolher o formato da semana: depoimento em vídeo curto, print de avaliação do Google, antes e depois ou caso contado em carrossel.",
      "Contar a história em 3 partes: situação do cliente, o que foi feito, resultado.",
      "Publicar 1 por semana, no mesmo dia, e guardar os melhores no destaque de depoimentos.",
    ],
    ferramentas: ["Termo de autorização (modelo)", "Instagram", "Canva"],
    meta: "4 provas por mês; destaque de depoimentos com pelo menos 6 itens em 60 dias.",
    tempo: "1 hora por semana.",
    cuidados: et ? [...etica, et.depoTxt, et.antesTxt].filter(Boolean) as string[] : undefined,
  };
  if (/^Publicar 1 conteúdo educativo/.test(t)) return {
    objetivo: "Mostrar autoridade de forma ética e ser lembrado na hora da escolha.",
    passos: [
      `Listar as 20 dúvidas mais comuns de quem procura ${ramo} (perguntas que chegam no WhatsApp são a melhor fonte).`,
      "Transformar cada dúvida em 1 carrossel (5 a 7 telas) ou 1 Reels curto.",
      "Estrutura: pergunta na capa, explicação simples, quando procurar um profissional, chamada para o contato.",
      "Publicar 1 por semana e reaproveitar no Google (post do Perfil da Empresa) e no site.",
    ],
    ferramentas: ["Canva", "CapCut", "Instagram"],
    meta: "4 conteúdos educativos por mês.",
    tempo: "1 a 2 horas por semana.",
    cuidados: et ? etica : undefined,
  };
  if (/^Revisar posts com depoimentos/.test(t)) return {
    objetivo: `Tirar do perfil o que o ${et?.norma || "código de ética"} não permite, antes que vire problema no conselho.`,
    passos: [
      `Revisar os posts e stories destacados que mostram depoimento, resultado ou ${quem} identificável.`,
      "Arquivar (não apagar) os que não podem ficar: três pontinhos > Arquivar.",
      "Reescrever legendas que prometem resultado ou usam superlativos (\"o melhor\", \"garantido\").",
      "Remover dos destaques os stories com depoimentos ou imagens de atendidos.",
      "Substituir por conteúdo educativo (ver ação de conteúdo educativo).",
    ],
    ferramentas: ["Instagram (arquivar)"],
    meta: "Perfil revisado hoje; nenhum post fora da norma.",
    tempo: "1 a 2 horas.",
    cuidados: etica,
  };

  // ======================= GOOGLE =======================
  if (/^Criar e verificar o Perfil da Empresa/.test(t)) return {
    objetivo: `Aparecer no Google e no Maps para quem busca "${ramo}" em ${cidade}.`,
    passos: [
      "Acessar business.google.com com a conta Google da empresa e clicar em Adicionar empresa.",
      `Nome exatamente como na fachada (${ctx.negocio}), sem palavras extras. Categoria principal: a mais próxima de "${ctx.segmento}".`,
      "Endereço (ou área atendida, se atende no cliente), telefone e site ou link do WhatsApp.",
      "Fazer a verificação (vídeo, ligação ou carta, conforme o Google pedir).",
      "Completar: horário, descrição de 750 caracteres com serviços e bairros, 10 fotos, serviços com descrição.",
      "Publicar o primeiro post no perfil e pedir as primeiras avaliações" + (et && !et.aval ? " (neste ramo, sem pedir avaliação: só completar o perfil)." : "."),
    ],
    ferramentas: ["Perfil da Empresa no Google (business.google.com)", "Google Maps"],
    meta: `Perfil verificado em até 15 dias; aparecer na busca pelo nome em ${cidade} logo após a verificação.`,
    tempo: "1 hora + o prazo de verificação do Google.",
    cuidados: et ? etica : undefined,
  };
  if (/^Corrigir o status de/.test(t)) return {
    objetivo: "Parar de aparecer como fechado para quem pesquisa.",
    passos: [
      "Entrar no Perfil da Empresa > Editar perfil > Horário > marcar como Aberto e revisar o horário.",
      "Se o Google marcou por sugestão de usuário, confirmar as informações e enviar.",
      "Se não resolver em 3 dias, abrir chamado no suporte do Perfil da Empresa com foto da fachada aberta.",
    ],
    ferramentas: ["Perfil da Empresa no Google"],
    meta: "Status corrigido em até 3 dias.",
    tempo: "30 minutos.",
  };
  if (/^Reivindicar o Perfil/.test(t)) return {
    objetivo: "Assumir o controle do perfil que já existe (hoje qualquer pessoa pode sugerir alterações).",
    passos: [
      "Abrir o perfil no Google Maps > \"É o proprietário desta empresa?\" > Reivindicar.",
      "Fazer a verificação pedida pelo Google.",
      "Se outra pessoa já for dona, pedir acesso pelo próprio Google (ele envia o pedido ao proprietário atual).",
      "Depois de reivindicar: completar horário, fotos, descrição e serviços.",
    ],
    ferramentas: ["Google Maps", "Perfil da Empresa no Google"],
    meta: "Perfil reivindicado em até 15 dias.",
    tempo: "30 minutos + prazo de verificação.",
  };
  if (/^Ligar o site ou o WhatsApp ao Perfil/.test(t)) return {
    objetivo: "Dar a quem encontra a empresa no Maps um caminho além de ligar.",
    passos: [
      "Perfil da Empresa > Editar perfil > Contato > Site: colocar o site ou o link do WhatsApp (wa.me).",
      "Ativar o chat/WhatsApp no perfil, se a opção aparecer para a sua categoria.",
      "Usar um link com rastreio (ex.: ?utm_source=google&utm_medium=perfil) para saber quantos chegam pelo Maps.",
    ],
    ferramentas: ["Perfil da Empresa no Google", "Google Analytics (se tiver site)"],
    meta: "Link no ar hoje; acompanhar cliques no site em Desempenho do perfil.",
    tempo: "15 minutos.",
  };
  if (/^Subir de 10 a 15 fotos/.test(t)) return {
    objetivo: `Sair de ${fmt(g.fotos)} fotos para 15 ou mais: perfil com fotos recebe mais cliques e pedidos de rota.`,
    passos: [
      `Fotografar com o celular na horizontal, de dia: fachada (para achar o lugar), recepção/ambiente, equipe trabalhando${et && (et.sigilo || et.antes === "vedado") ? `, sem ${quem}` : ", trabalhos prontos"}.`,
      "Logo e foto de capa nas medidas do Google (logo quadrado; capa 1024×576).",
      "Subir em Perfil da Empresa > Adicionar fotos, com nomes de arquivo descritivos (ex.: barbearia-centro-jundiai.jpg).",
      "Repetir 2 a 4 fotos novas por mês para o perfil parecer vivo.",
    ],
    ferramentas: ["Celular", "Perfil da Empresa no Google"],
    meta: "15 fotos em 7 dias e fotos novas todo mês.",
    tempo: "1 hora.",
    cuidados: et ? etica : undefined,
  };
  if (/^Responder as avaliações negativas/.test(t)) return {
    objetivo: "Mostrar cuidado para todo cliente novo que lê a crítica antes de decidir.",
    passos: et?.sigilo ? [
      "Responder em até 24 horas, com calma e sem discutir.",
      "Agradecer o retorno e lamentar a experiência, sem confirmar que a pessoa foi atendida nem comentar detalhes do caso.",
      "Convidar para conversar por um canal privado (telefone ou WhatsApp da empresa).",
      "Nunca expor informação do atendimento na resposta pública.",
    ] : [
      "Responder em até 24 horas, com calma e sem discutir.",
      "Modelo: agradecer, reconhecer o ponto, dizer o que foi ou será feito e convidar para resolver no privado.",
      "Se houver erro de fato, corrigir e contar na resposta (\"Ajustamos o horário de…\").",
      "Se a avaliação for falsa ou ofensiva, denunciar pelo próprio Google (três pontinhos > Denunciar avaliação).",
    ],
    ferramentas: ["Perfil da Empresa no Google > Avaliações"],
    meta: `Responder as ${fmt(g.negativas_sem_resposta)} críticas sem resposta hoje e toda nova em até 24 horas.`,
    tempo: "10 minutos por avaliação.",
    cuidados: et ? etica : undefined,
  };
  if (/^Pedir avaliação no Google|^Voltar a receber avaliações/.test(t)) return {
    objetivo: `Subir de ${fmt(g.avaliacoes)} avaliações para perto da média dos concorrentes${mediaConc ? ` (${fmt(mediaConc)})` : ""}: volume pesa na posição do Maps.`,
    passos: [
      "Pegar o link curto de avaliação: Perfil da Empresa > Pedir avaliações > copiar o link.",
      `Mensagem pronta no WhatsApp, enviada logo depois do atendimento: "Oi, [nome]! Obrigado por escolher ${ctx.negocio}. Se puder, deixe sua opinião aqui, ajuda muito: [link]".`,
      "Criar a mensagem como resposta rápida no WhatsApp Business (atalho /avaliacao).",
      "Colocar um QR code do link no balcão ou na recepção.",
      "Meta interna: pedir para 100% dos atendidos e conferir toda sexta quantas chegaram.",
      "Nunca oferecer desconto ou brinde em troca de avaliação (o Google proíbe).",
    ],
    ferramentas: ["Perfil da Empresa no Google", "WhatsApp Business (respostas rápidas)", "Gerador de QR code"],
    meta: `Pelo menos 4 avaliações novas por mês${lider ? `; em 6 meses, reduzir pela metade a distância para ${lider.titulo} (${fmt(lider.avaliacoes)})` : ""}.`,
    tempo: "30 minutos para montar + 10 segundos por cliente.",
    cuidados: et ? [...etica, "Convidar sem oferecer nada em troca e responder sem confirmar atendimento."] : undefined,
  };
  if (/^Cuidar da reputação no Google/.test(t)) return {
    objetivo: `Fortalecer o perfil no Maps sem pedir depoimentos, como pede o ${et?.norma || "código de ética"}.`,
    passos: [
      "Completar 100% do perfil: categoria, serviços com descrição, horário, fotos do ambiente e descrição.",
      "Publicar 1 post informativo por semana no Perfil da Empresa (pode reaproveitar o conteúdo educativo do Instagram).",
      "Responder toda avaliação que chegar, com cordialidade e sigilo, sem confirmar atendimento.",
      "Cadastrar a perguntas e respostas do perfil com as dúvidas frequentes (sem orientação individual).",
      "Manter nome, endereço e telefone idênticos no Google, no site e no Instagram.",
    ],
    ferramentas: ["Perfil da Empresa no Google"],
    meta: "Perfil completo em 7 dias; 4 posts por mês; todas as avaliações respondidas.",
    tempo: "1 hora para completar + 20 minutos por semana.",
    cuidados: etica,
  };
  if (/^Responder todas as avaliações/.test(t)) return {
    objetivo: `Mostrar que a empresa cuida de quem a avalia (hoje ${fmt(g.taxa_resposta_pct)}% das recentes têm resposta).`,
    passos: [
      "Responder primeiro as negativas, depois as positivas, das mais recentes para as mais antigas.",
      et?.sigilo ? "Respostas curtas e cordiais, sem citar detalhes do atendimento nem confirmar que a pessoa é atendida." : "Respostas personalizadas: citar o nome da pessoa e algo que ela escreveu; evitar a mesma frase em todas.",
      "Incluir naturalmente o serviço e a cidade em algumas respostas (ajuda a busca local).",
      "Ativar as notificações de avaliação no app do Perfil da Empresa para responder no mesmo dia.",
    ],
    ferramentas: ["Perfil da Empresa no Google (app)"],
    meta: "100% das avaliações respondidas; novas em até 48 horas.",
    tempo: "1 hora para o atrasado + 5 minutos por nova.",
    cuidados: et ? etica : undefined,
  };
  if (/^Recuperar a nota/.test(t)) return {
    objetivo: `Levar a nota (${fmt(g.nota)}) para acima de 4,0: abaixo disso muita gente descarta a empresa.`,
    passos: [
      "Ler as críticas e listar os 3 problemas que mais se repetem.",
      "Corrigir na operação o que for possível (atendimento, prazo, limpeza, comunicação).",
      "Responder todas as críticas mostrando o que mudou.",
      et && !et.aval ? "Neste ramo não se pede avaliação: concentrar em responder bem e completar o perfil." : "Pedir avaliação a todos os clientes satisfeitos (ver ação de pedir avaliação): é o que dilui as notas baixas.",
      "Denunciar avaliações falsas ou ofensivas pelo Google.",
    ],
    ferramentas: ["Perfil da Empresa no Google"],
    meta: "Nota acima de 4,0 em 3 a 6 meses.",
    tempo: "Contínuo; 30 minutos por semana de acompanhamento.",
    cuidados: et ? etica : undefined,
  };
  if (/^Entrar no top 3 do Google Maps/.test(t)) return {
    objetivo: `Sair do ${c.posicao_negocio ? `${c.posicao_negocio}º lugar` : "fora da lista"} para o top 3 na busca por "${ramo}" em ${cidade}${lider ? `, onde ${lider.titulo} lidera com ${fmt(lider.avaliacoes)} avaliações` : ""}.`,
    passos: [
      `Categoria principal exatamente "${ctx.segmento}" (ou a mais próxima) e categorias secundárias para cada serviço.`,
      "Descrição e serviços com as palavras que o cliente usa na busca, citando bairros atendidos.",
      et && !et.aval ? "Sem pedir avaliações (regra da profissão): compensar com perfil 100% completo e posts semanais." : "Avaliações novas toda semana (ação de pedir avaliação) e respondidas.",
      "1 post por semana no Perfil da Empresa, com foto real.",
      "Nome, endereço e telefone iguais no Google, no site, no Instagram e em diretórios (Apontador, Facebook, etc.).",
      "Site com página de cada serviço citando a cidade e o mapa incorporado.",
      `Medir todo mês a posição buscando "${ramo}" em ${cidade} em aba anônima.`,
    ],
    ferramentas: ["Perfil da Empresa no Google", "Google Maps (aba anônima)", "Planilha de acompanhamento mensal"],
    meta: "Subir pelo menos 1 posição por mês até o top 3.",
    tempo: "2 horas para ajustar o perfil + 1 hora por semana.",
    cuidados: et ? etica : undefined,
  };

  // ======================= SITE =======================
  if (/^Criar um site próprio/.test(t)) return {
    objetivo: `Ter uma página oficial que confirme a empresa para o Google e receba quem chega do Maps e do Instagram${concs.length ? ` (${concs.filter((x) => x.tem_site).length} de ${concs.length} concorrentes já têm)` : ""}.`,
    passos: [
      "Uma página só, rápida no celular, com: título com serviço + cidade, serviços, fotos reais, como funciona, perguntas frequentes, mapa e contato.",
      "Botão flutuante de WhatsApp com mensagem pronta e botão de agendamento.",
      `Título da página (SEO): "${ctx.segmento} em ${cidade} | ${ctx.negocio}". Descrição com serviço, bairro e diferencial.`,
      "Domínio próprio (.com.br) e HTTPS ativo.",
      "Instalar Google Analytics e Pixel da Meta.",
      "Ligar o site no Perfil da Empresa e na bio do Instagram.",
      reg,
    ].filter(Boolean),
    ferramentas: ["Registro.br (domínio)", "Hospedagem com HTTPS", "Google Analytics", "Pixel da Meta"],
    meta: "Site no ar em 15 dias; primeiros contatos pelo botão de WhatsApp no primeiro mês.",
    tempo: "1 a 2 semanas de produção.",
    cuidados: et ? [...etica, ...(et.precoTxt ? [`Preço: ${et.precoTxt}.`] : [])] : undefined,
  };
  if (/^Colocar o site de volta no ar/.test(t)) return {
    objetivo: `Recuperar o site ${s.url || ""} que não abriu no teste${s.status_http ? ` (erro ${s.status_http})` : ""}.`,
    passos: [
      "Conferir se o domínio está pago (Registro.br ou onde foi comprado).",
      "Conferir se a hospedagem está ativa e sem pendência financeira.",
      "Testar em outro aparelho e rede; se der erro 5xx, abrir chamado com a hospedagem.",
      "Se o site estiver muito antigo, colocar no ar uma página simples provisória com contato e WhatsApp.",
      "Ativar um monitor gratuito de disponibilidade para ser avisado se cair de novo.",
    ],
    ferramentas: ["Registro.br", "Painel da hospedagem", "UptimeRobot (monitor gratuito)"],
    meta: "Site no ar hoje.",
    tempo: "1 a 3 horas.",
  };
  if (/^Colocar botão de WhatsApp/.test(t)) return {
    objetivo: "Converter visitante do site em conversa, que é onde o cliente quer falar.",
    passos: [
      "Botão flutuante no canto inferior direito, em todas as páginas.",
      "Link wa.me com mensagem pronta: \"Olá! Vim pelo site e quero agendar\".",
      "Repetir o botão no topo e no fim da página inicial.",
      "Medir os cliques como evento no Google Analytics.",
    ],
    ferramentas: ["Plugin ou código do botão de WhatsApp", "Google Analytics"],
    meta: "Botão no ar hoje; acompanhar cliques por semana.",
    tempo: "30 minutos.",
  };
  if (/^Adaptar o site para celular/.test(t)) return {
    objetivo: "A maioria das buscas locais é no celular: o site precisa abrir bem nele.",
    passos: [
      "Testar no PageSpeed Insights (pagespeed.web.dev) e anotar os problemas de celular.",
      "Usar layout responsivo (uma coluna no celular, textos de 16px ou mais, botões grandes).",
      "Comprimir as imagens (WebP) e tirar o que pesa e não ajuda.",
      "Testar em 2 celulares diferentes antes de publicar.",
    ],
    ferramentas: ["PageSpeed Insights", "Squoosh (imagens)"],
    meta: "Nota de celular acima de 70 no PageSpeed em 15 dias.",
    tempo: "1 a 5 dias, conforme o site.",
  };
  if (/^Ativar o HTTPS/.test(t)) return {
    objetivo: "Tirar o aviso de \"não seguro\" do navegador.",
    passos: [
      "No painel da hospedagem, ativar o certificado SSL gratuito (Let's Encrypt).",
      "Forçar o redirecionamento de http para https.",
      "Conferir se imagens e scripts carregam por https (sem conteúdo misto).",
    ],
    ferramentas: ["Painel da hospedagem"],
    meta: "Cadeado ativo em 7 dias.",
    tempo: "30 minutos a 2 horas.",
  };
  if (/^Instalar Google Analytics/.test(t)) return {
    objetivo: "Saber quantas pessoas chegam pelo site, de onde vêm e quantas chamam no WhatsApp.",
    passos: [
      "Criar a propriedade GA4 em analytics.google.com e instalar a tag (ou pelo Google Tag Manager).",
      "Instalar o Pixel da Meta (para anúncios e públicos de remarketing).",
      "Criar o evento de clique no WhatsApp e no agendamento como conversão.",
      "Ligar o Analytics ao Search Console para ver as buscas que trazem gente.",
      "Colocar o aviso de cookies com aceite antes de medir (LGPD).",
    ],
    ferramentas: ["Google Analytics 4", "Google Tag Manager", "Pixel da Meta", "Google Search Console"],
    meta: "Medição ativa em 7 dias; relatório mensal de visitas e cliques.",
    tempo: "1 a 2 horas.",
  };
  if (/^Colocar agendamento online/.test(t)) return {
    objetivo: "Deixar quem pesquisa à noite ou no fim de semana marcar na hora, sem esperar resposta.",
    passos: [
      `Escolher uma agenda online adequada a ${ramo} (ex.: Google Agenda com página de agendamento, Calendly, Trinks, AppBarber, Doctoralia, conforme o ramo).`,
      "Cadastrar serviços, duração e horários disponíveis.",
      "Colocar o link no site, na bio do Instagram e no Perfil da Empresa (botão Agendar).",
      "Ativar lembretes automáticos para reduzir faltas.",
    ],
    ferramentas: ["Agenda online do ramo", "Google Agenda"],
    meta: "Agendamento no ar em 15 dias; % dos horários marcados online acompanhado por mês.",
    tempo: "2 a 4 horas.",
  };
  if (/^Ligar Instagram, Google e site/.test(t)) return {
    objetivo: "Fazer o cliente não se perder entre um canal e outro.",
    passos: [
      "Bio do Instagram leva ao WhatsApp ou à agenda.",
      "Perfil da Empresa leva ao site (ou ao WhatsApp).",
      "Site tem botão de WhatsApp, link para o Instagram e mapa incorporado.",
      "Usar o mesmo link de WhatsApp com mensagem pronta em todos os canais, com uma palavra diferente por canal para saber a origem.",
      "Conferir nome, endereço e telefone idênticos em todos.",
    ],
    ferramentas: ["Instagram", "Perfil da Empresa no Google", "Site"],
    meta: "Todas as ligações funcionando em 7 dias.",
    tempo: "1 hora.",
  };

  // ======================= CHATS DE IA =======================
  if (/^Aparecer nas respostas das IAs/.test(t)) {
    const resp: any[] = Array.isArray(d?.ia?.respostas) ? d.ia.respostas.filter((x: any) => x.citou !== null) : [];
    const outros = [...new Set(resp.flatMap((x) => (x.citou ? [] : x.citados)))].slice(0, 4);
    const esp: string | null = d?.ia?.especialidade || null;
    const alvo = `${ramo}${esp ? ` especialista em ${esp}` : ""} em ${cidade}`;          // a busca que queremos ganhar
    const pergunta = String(d?.ia?.pergunta || "").split(" Liste")[0];
    // domínio do site (do diagnóstico ou do Perfil do Google) para os testes "site:"
    const dom = String(d?.site?.url || d?.google?.site || "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0] || "dominio-da-empresa";
    // situação de cada IA no diagnóstico, para o título de cada seção
    const status = (nome: string) => {
      const x = (d?.ia?.respostas || []).find((r: any) => r.ia === nome);
      if (!x || x.citou === null) return "não consultado neste diagnóstico";
      return x.citou ? `hoje cita ${ctx.negocio}${x.posicao ? ` em ${x.posicao}º` : ""}` : `hoje não cita${x.citados?.length ? `; recomenda ${x.citados.slice(0, 3).join(", ")}` : ""}`;
    };
    const diretorios = /psicolog|medic|odont|dentist|nutri|fisio|fono|clinica|saude|terap|estetic/i.test(ctx.segmento)
      ? "Doctoralia, BoaConsulta e o site do conselho regional (quando permite perfil público)"
      : /advoc|juridic|contab/i.test(ctx.segmento) ? "Jusbrasil, guias da OAB/CRC e diretórios jurídicos ou contábeis da cidade"
      : "GetNinjas, Apontador, Guiamais, TripAdvisor (se for comida ou lazer) e guias de bairro";
    return {
      objetivo: `Ser citado quando alguém pergunta ao ChatGPT, Gemini, Perplexity ou Claude por "${alvo}" (hoje: ${resp.filter((x) => x.citou).length} de ${resp.length} IAs${outros.length ? `; citam ${outros.join(", ")}` : ""}).${pergunta ? ` Pergunta usada no diagnóstico: "${pergunta}".` : ""}`,
      // base que vale para as 4 IAs: elas só recomendam quem conseguem encontrar e confirmar em mais de uma fonte
      passos: [
        `Definir a frase da empresa e usar igual em todo lugar: "${ctx.negocio}${esp ? ` — ${ctx.segmento} especialista em ${esp}` : ` — ${ctx.segmento}`} em ${cidade}". O mesmo nome, endereço e telefone no Google, site, Instagram e diretórios.`,
        "robots.txt do site liberando os robôs das IAs: Googlebot (Gemini), OAI-SearchBot (ChatGPT), PerplexityBot (Perplexity) e Claude-SearchBot (Claude). Se o site usa Cloudflare, conferir que a opção de bloquear robôs de IA está desligada.",
        `Uma página no site só para "${alvo}": título e H1 com essa frase, texto que responde o que é, para quem é, como funciona o atendimento e como agendar, e uma seção de perguntas frequentes.`,
        `Dados estruturados (schema.org): LocalBusiness ou o tipo do ramo, com nome, endereço, telefone, horário, areaServed (${cidade}), knowsAbout${esp ? ` ("${esp}")` : " (as especialidades)"} e sameAs apontando para Instagram, Perfil do Google e diretórios.`,
        "Arquivo llms.txt na raiz do site resumindo quem é a empresa, especialidades, cidade, como agendar e os links oficiais.",
        `Ser citado por terceiros: diretórios do ramo (${diretorios}), listas e matérias "${alvo}", portais e blogs da cidade, parceiros. As IAs recomendam quem aparece em fontes que elas já confiam.`,
      ],
      secoes: [
        { titulo: `ChatGPT: ${status("ChatGPT")}`, passos: [
          "De onde ele tira a resposta: a busca do ChatGPT consulta o índice do Bing e o robô próprio da OpenAI (OAI-SearchBot), e para empresas locais também puxa dados de mapas (Bing Places e diretórios). Quem não está no Bing quase nunca aparece.",
          `Conferir se já está indexado: pesquisar site:${dom} no bing.com. Se não aparece nenhuma página, o ChatGPT não enxerga o site.`,
          "Bing Webmaster Tools (bing.com/webmasters): entrar com a conta Microsoft, escolher \"Importar do Google Search Console\" (verifica o site sozinho) ou verificar pelo DNS, e enviar o sitemap.xml.",
          "Na mesma ferramenta, usar \"Inspeção de URL\" na página principal e na página da especialidade e clicar em \"Solicitar indexação\".",
          "Ativar o IndexNow (no Bing Webmaster, em Configurações > IndexNow, ou com plugin no WordPress, ou nativo em Cloudflare, Wix e Duda): avisa o Bing na hora em que uma página muda.",
          "Bing Places for Business (bingplaces.com): \"Importar do Google\" traz o perfil inteiro; conferir nome, categoria, telefone, horário e site, e confirmar a verificação (por e-mail, telefone ou cartão).",
          "robots.txt: liberar o OAI-SearchBot (alimenta a busca) e o ChatGPT-User (abre as páginas quando alguém clica). O GPTBot é só treino de modelo; pode ficar bloqueado sem afetar a recomendação.",
          `Testar no ChatGPT, em uma conversa nova, com a busca ligada e sem estar logado na conta da empresa: "${pergunta || alvo}". Clicar em "Fontes" e anotar os sites que ele usou: aparecer nesses sites é o atalho.`,
          "Prazo: o Bing costuma indexar em 2 a 10 dias depois do envio; a resposta do ChatGPT muda em algumas semanas.",
        ] },
        { titulo: `Gemini: ${status("Gemini")}`, passos: [
          "De onde ele tira a resposta: o Gemini usa a busca do Google e o Google Maps. Para empresa local, o que mais pesa é o Perfil da Empresa no Google: é a IA que mais depende do SEO local.",
          `Conferir se já está indexado: pesquisar site:${dom} no google.com e procurar o nome da empresa no Google Maps.`,
          `Perfil da Empresa (business.google.com): categoria principal certa, categorias secundárias, lista de serviços com descrição${esp ? ` (incluindo "${esp}")` : ""}, descrição de até 750 caracteres com especialidade e cidade, horário, fotos reais e link do site.`,
          "Avaliações recentes, com resposta a cada uma (respeitando as regras do conselho da profissão, quando houver): volume e frequência pesam na ordem do Maps, que é a mesma que o Gemini repete.",
          "Google Search Console (search.google.com/search-console): verificar o domínio, enviar o sitemap.xml e usar \"Inspeção de URL\" > \"Solicitar indexação\" na página da especialidade.",
          "No relatório \"Desempenho\" do Search Console, ver por quais buscas o site já aparece e reforçar essas palavras na página da especialidade.",
          "Posts semanais no Perfil da Empresa sobre a especialidade, com link para a página do site.",
          "robots.txt: liberar o Googlebot. O Google-Extended controla só o treino do Gemini; bloqueá-lo não tira a empresa das respostas com busca, mas não há motivo para bloquear.",
          `Testar no Gemini (gemini.google.com) e no Modo IA do Google: "${pergunta || alvo}". Se aparecer o card do Maps de outra empresa, comparar perfil, categorias e avaliações com ela.`,
          "Prazo: mudanças no Perfil da Empresa aparecem em dias; posição no Maps e no Gemini, em 4 a 12 semanas.",
        ] },
        { titulo: `Perplexity: ${status("Perplexity")}`, passos: [
          "De onde ele tira a resposta: o Perplexity tem índice próprio (robô PerplexityBot), complementado por buscadores, e mostra as fontes numeradas de cada resposta. Dá para ver exatamente quem ele está lendo.",
          "Conferir se já está indexado: perguntar no Perplexity \"o que é " + ctx.negocio + " em " + cidade + "?\". Se ele não acha nada ou confunde com outra empresa, o site ainda não está no índice dele.",
          "robots.txt: liberar o PerplexityBot (indexa) e o Perplexity-User (abre a página quando alguém pergunta). Se o site usa Cloudflare, desligar \"Bloquear bots de IA\" ou criar exceção para esses dois.",
          `Fazer a pergunta "${pergunta || alvo}" e abrir cada fonte numerada. Anotar o tipo de fonte (diretório, lista \"melhores de\", matéria, Reddit, site de concorrente) e conseguir entrar nas mesmas.`,
          `Perfis completos nos diretórios do ramo (${diretorios}), com o mesmo nome, endereço e telefone do Google: o Perplexity cita muito esse tipo de página.`,
          "Conteúdo recente e citável no site: artigos curtos com data de atualização visível, título em forma de pergunta do cliente e resposta direta no primeiro parágrafo.",
          "Prazo: quando a página entra numa fonte que ele já cita, a mudança aparece em dias; o índice próprio leva algumas semanas.",
        ] },
        { titulo: `Claude: ${status("Claude")}`, passos: [
          "De onde ele tira a resposta: a busca na web do Claude usa o Brave Search como buscador e o robô Claude-SearchBot para ler as páginas. Quem não está no Brave raramente aparece.",
          `Conferir se já está indexado: pesquisar "${ctx.negocio}" e "${alvo}" em search.brave.com.`,
          "O Brave não tem painel para webmasters nem envio de sitemap: ele descobre sites pelos links e pela navegação dos usuários do navegador Brave. O caminho é ter links vindos de sites que ele já conhece (diretórios, portais e guias da cidade, parceiros, perfis em redes).",
          "robots.txt: liberar o Claude-SearchBot (busca) e o Claude-User (abre a página a pedido do usuário). O ClaudeBot é treino; liberar não atrapalha.",
          "Página \"Sobre\" completa (quem atende, formação, especialidade, cidade, endereço) e o mesmo nome em várias fontes: o Claude cruza fontes e evita recomendar quem aparece em uma só.",
          `Testar no Claude (claude.ai) com a busca na web ligada: "${pergunta || alvo}". Ver os links citados e conseguir aparecer neles.`,
          "Prazo: depende de o Brave encontrar o site; com links de diretórios e portais, de 2 a 6 semanas.",
        ] },
      ],
      ferramentas: ["Perfil da Empresa no Google", "Google Search Console", "Bing Webmaster Tools", "Bing Places for Business", "IndexNow", "Gerador de schema.org", "Brave Search (teste)", "ChatGPT, Gemini, Perplexity e Claude (teste mensal)"],
      meta: "Aparecer em pelo menos 2 das 4 IAs em 90 dias e em todas em 6 meses (o diagnóstico mede de novo a cada mês).",
      tempo: "6 a 10 horas de ajustes iniciais + 2 horas por mês.",
      cuidados: [
        ...etica,
        "As IAs mudam as fontes e os buscadores que usam com frequência: conferir a resposta de cada uma todo mês, e não só confiar nesta lista.",
      ],
    };
  }

  // ======================= TIKTOK E ATENDIMENTO =======================
  if (/^Postar no TikTok/.test(t)) return {
    objetivo: "Alcançar gente nova da cidade reaproveitando os Reels, sem trabalho extra.",
    passos: [
      "Baixar os Reels sem marca d'água (salvar do CapCut antes de postar no Instagram).",
      "Postar no TikTok 3 vezes por semana, com legenda curta e 3 a 5 hashtags do ramo e da cidade.",
      "Ativar a localização da empresa no vídeo quando disponível.",
      "Responder os comentários no mesmo dia.",
    ],
    ferramentas: ["TikTok", "CapCut"],
    meta: "12 vídeos por mês; média de visualizações acima dos seguidores em 60 dias.",
    tempo: "5 minutos por vídeo (reaproveitado).",
    cuidados: et ? etica : undefined,
  };
  if (/^Ativar resposta automática/.test(t)) return {
    objetivo: "Ninguém ficar sem resposta: quem pesquisa costuma chamar mais de um lugar.",
    passos: [
      "Instalar o WhatsApp Business no número da empresa.",
      "Ferramentas comerciais > Mensagem de saudação: apresentação, horário de atendimento e link da agenda.",
      "Mensagem de ausência fora do horário, dizendo quando vai responder.",
      "Criar 5 respostas rápidas (/preco, /endereco, /horario, /agenda, /avaliacao) com os textos prontos.",
      "Etiquetas para organizar: Novo contato, Agendado, Cliente, Aguardando resposta.",
      "Catálogo com os principais serviços" + (et && et.preco !== "livre" ? " (sem preço, se a norma restringir)." : "."),
    ],
    ferramentas: ["WhatsApp Business"],
    meta: "Primeira resposta automática imediata; resposta humana em até 1 hora no horário comercial.",
    tempo: "1 hora.",
    cuidados: et ? etica : undefined,
  };
  if (/^Trocar o "impulsionar"|^Testar anúncios de mensagem/.test(t)) return {
    objetivo: "Trocar curtidas por conversas no WhatsApp com quem está perto.",
    passos: [
      "Meta Ads (adsmanager.facebook.com) > Criar campanha > Objetivo Engajamento > Mensagens > WhatsApp.",
      `Público: raio de 3 a 8 km de ${cidade}, idade e interesses do cliente típico de ${ramo}.`,
      "Criativo: o Reels com mais alcance ou um vídeo curto com a oferta principal e rosto.",
      "Verba de teste: R$ 15 a R$ 30 por dia por 7 dias.",
      "Medir custo por conversa e quantas viram agendamento; manter o que custa menos.",
    ],
    ferramentas: ["Gerenciador de Anúncios da Meta", "WhatsApp Business"],
    meta: "Custo por conversa conhecido em 7 dias e campanha contínua com o melhor criativo.",
    tempo: "1 hora para montar + 15 minutos por dia para acompanhar.",
  };
  if (/^Avaliar anúncios dentro da norma/.test(t)) return {
    objetivo: `Testar anúncios sem ferir o ${et?.norma || "código de ética"}.`,
    passos: [
      "Anúncio só informativo: quem é o profissional, especialidade, registro, região e como agendar.",
      "Sem preço, promoção, sorteio, antes e depois ou promessa de resultado.",
      "Público por região (raio da cidade) e interesse no tema; evitar segmentação por condição de saúde ou situação sensível.",
      "Verba pequena de teste (R$ 10 a R$ 20 por dia) e medir custo por conversa.",
    ],
    ferramentas: ["Gerenciador de Anúncios da Meta", "Google Ads (busca)"],
    meta: "Saber em 15 dias se o anúncio traz contatos a um custo que vale a pena.",
    tempo: "1 hora para montar.",
    cuidados: etica,
  };
  return null;
}
