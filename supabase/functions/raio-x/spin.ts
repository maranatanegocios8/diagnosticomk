// Guia SPIN da reunião de 30 min com o lead (SÓ USO INTERNO: sai pelo ?interno, que exige login da equipe).
// Montado por regras a partir do diagnóstico e do quiz: nada de IA e nada inventado. O que o diagnóstico
// não sabe (ticket, agenda, quantos clientes perde) fica em branco para preencher na reunião.
// Funções puras: testadas em spin_test.ts.
import { ROTULOS_RESPOSTAS } from "./auditoria.ts";
import type { CampoAnotacao } from "./anotacoes.ts";

export type EntradaSpin = {
  empresa: { negocio: string; segmento: string; cidade: string };
  lead: { nome: string };
  respostas: Record<string, string>;
  auditoria: any; // retorno de auditar(): nota, rotulo, revelacoes, etica, plano_interno.areas
  dados: any; // dados brutos do diagnóstico (google, instagram, site, concorrentes)
};

export type GuiaSpin = {
  titulo: string;
  subtitulo: string;
  objetivo: string[];
  ficha: { rotulo: string; valor: string }[];
  achados: { achado: string; dor: string }[];
  tese: string;
  roteiro: { etapa: string; minutos: string; foco: string }[];
  abertura: string;
  perguntas: { letra: "S" | "P" | "I" | "N"; titulo: string; itens: string[] }[];
  conta: { linhas: { rotulo: string; valor: string }[]; dica: string };
  objecoes: { objecao: string; resposta: string }[];
  fechamento: string;
  regras: string[];
  anotacoes: { id: CampoAnotacao; rotulo: string }[]; // caixas da tabela de anotações (as observações ficam à parte)
};

const PERGUNTAR = "Perguntar na reunião";
const txt = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const fmt = (n: number) => n.toLocaleString("pt-BR");
const nota1 = (n: number) => n.toFixed(1).replace(".", ",");
const rotulo = (k: string, v: string | undefined) => (v && ROTULOS_RESPOSTAS[k]?.[v]) || "";
const semPonto = (s: string) => s.replace(/[.\s]+$/, "");

// de onde vêm os clientes, como aparece nas frases
const ORIGEM: Record<string, string> = { indicacao: "indicação", instagram: "Instagram", google: "Google e Google Maps", passagem: "pessoas que passam na frente", anuncios: "anúncios pagos" };
const TEMPO: Record<string, string> = { "5min": "em até 5 minutos", "1h": "em até 1 hora", mesmo_dia: "no mesmo dia", demora: "às vezes depois de mais de um dia" };
const INVESTE: Record<string, string> = { nada: "ainda não investe em marketing", impulsiono: "só impulsiona posts de vez em quando", ate_500: "investe até R$ 500 por mês em marketing", "500_2000": "investe de R$ 500 a R$ 2 mil por mês em marketing", mais_2000: "investe mais de R$ 2 mil por mês em marketing" };

// um achado do guia: o que encontramos, a ligação com a dor, a lacuna para a tese e a pergunta de Problema.
// Cada frase vem do achado exato (rótulo da revelação ou chave da área), nunca de uma categoria ampla:
// o vendedor lê isto para o lead, então nada pode afirmar o que os dados não mostram.
type Item = { achado: string; dor: string; lacuna: string; pergunta: string; familia: string; reserva?: boolean };
const plural = (q: string) => (q === "tutor" ? "tutores" : q === "usuário" ? "usuários" : `${q}s`);

export function montarGuiaSpin(e: EntradaSpin): GuiaSpin {
  const emp = e.empresa || ({} as EntradaSpin["empresa"]);
  const negocio = txt(emp.negocio) || "a empresa", seg = txt(emp.segmento) || "o seu ramo", cidade = txt(emp.cidade) || "a sua cidade";
  const segMin = seg.toLowerCase();
  // só respostas que existem no quiz: um valor forjado como "constructor" acharia uma função nos mapas de frases
  const r: Record<string, string> = Object.fromEntries(Object.entries(e.respostas || {}).filter(([k, v]) =>
    typeof v === "string" && (k === "desafio" || (Object.hasOwn(ROTULOS_RESPOSTAS, k) && Object.hasOwn(ROTULOS_RESPOSTAS[k], v)))));
  const a = e.auditoria || {};
  const d = e.dados || {};
  const et = a.etica || null;
  const primeiro = txt(e.lead?.nome).split(/\s+/)[0] || "[nome]";
  // como a profissão chama quem atende (paciente, cliente, tutor, aluno, usuário), conforme a regra do conselho
  const cl = txt(et?.quem) || "cliente", cls = plural(cl);
  const Cls = cls[0].toUpperCase() + cls.slice(1);

  const g = d.google || null, ig = d.instagram || null, s = d.site || null, cc = d.concorrentes || null;
  const gNota = num(g?.nota), gAval = num(g?.avaliacoes), pos = num(cc?.posicao_negocio);
  const temSite = !!(s?.tem_site && s.online !== false);
  const semGoogle = !!(g && !g.encontrado && !g.falhou);

  // ---------------- ficha rápida
  const vGoogle = g?.encontrado
    ? [gNota !== null ? `nota ${nota1(gNota)}` : "", gAval !== null ? `${fmt(gAval)} avaliações` : "", pos !== null ? `${pos}º na busca por ${segMin}` : ""].filter(Boolean).join(" · ") || "Encontrado"
    : semGoogle ? "Não aparece no Google Maps" : PERGUNTAR;
  const segs = num(ig?.seguidores), ultPost = num(ig?.ultimo_post_dias);
  const vInsta = ig?.encontrado
    ? [txt(ig.username) ? `@${txt(ig.username)}` : "", segs !== null ? `${fmt(segs)} seguidores` : "", ultPost !== null ? (ultPost === 0 ? "último post hoje" : `último post há ${ultPost} ${ultPost === 1 ? "dia" : "dias"}`) : ""].filter(Boolean).join(" · ") || "Encontrado"
    : ig?.pulado ? "Não informou perfil" : ig && ig.encontrado === false && !ig.falhou ? "Perfil não encontrado" : PERGUNTAR;
  const siteFora = !!(s?.tem_site && s.online === false);
  const hostSite = txt(s?.host || s?.url).replace(/^https?:\/\//, "").replace(/\/$/, "");
  const vSite = temSite ? "Tem site próprio" : siteFora ? `Site fora do ar no teste${hostSite ? ` (${hostSite})` : ""}` : s ? "Não tem site próprio" : PERGUNTAR;
  const invest = rotulo("investimento", r.investimento);
  const disposto = r.investimento === "nada" ? rotulo("disposto_investir", r.disposto_investir) : "";
  const notaGeral = num(a.nota);
  const ficha = [
    { rotulo: "Ramo", valor: seg },
    { rotulo: "Cidade", valor: cidade },
    { rotulo: "Nota do diagnóstico", valor: notaGeral !== null ? `${nota1(notaGeral)} de 10${txt(a.rotulo) ? ` (${txt(a.rotulo)})` : ""}` : PERGUNTAR },
    { rotulo: "Faturamento", valor: rotulo("faturamento", r.faturamento) || PERGUNTAR },
    { rotulo: "Investimento em marketing", valor: invest ? invest + (disposto ? ` · disposto a investir: ${disposto}` : "") : PERGUNTAR },
    { rotulo: "De onde vêm os clientes", valor: rotulo("origem_clientes", r.origem_clientes) || PERGUNTAR },
    { rotulo: "Tempo de resposta", valor: rotulo("tempo_resposta", r.tempo_resposta) || PERGUNTAR },
    { rotulo: "Objetivo em 90 dias", valor: rotulo("objetivo", r.objetivo) || PERGUNTAR },
    { rotulo: "Maior desafio", valor: txt(r.desafio) || PERGUNTAR },
    { rotulo: "Google", valor: vGoogle },
    { rotulo: "Instagram", valor: vInsta },
    { rotulo: "Site", valor: vSite },
  ];

  // ---------------- achados (escolha 3)
  const P_MAPS = `"Quando alguém busca ${segMin} em ${cidade} no Maps, você aparece antes ou depois dos concorrentes?"`;
  const P_AVAL = `"Você pede avaliação no Google para quem atende? O que acontece quando alguém te compara com quem tem mais avaliações?"`;
  const P_RESP = `"Quem responde as avaliações do Google? Já viu as que estão sem resposta?"`;
  const P_SEM_SITE = `"Quando alguém te acha no Google, para onde vai para saber mais e marcar?"`;
  const P_INSTA = `"Quem chega pelo Instagram chama no WhatsApp? Em que momento a conversa morre?"`;
  const DOR_INSTA = `É a vitrine que até o ${cl} indicado olha antes de chamar. Se não convence, ele não chama.`;
  const DOR_IA = `Quem pede indicação de ${segMin} em ${cidade} a uma IA que não cita você é levado para outro nome.`;
  const textoAchado = (valor: string, rot: string, texto: string) => [valor, rot].filter(Boolean).join(" ") + (texto ? `: ${texto}` : "");

  // revelação -> item, pelo rótulo exato que auditoria.ts produz
  const daRevelacao = (rv: any): Item => {
    const rot = txt(rv.rotulo), val = txt(rv.valor), tx = txt(rv.texto);
    const base = { achado: textoAchado(val, rot, tx) };
    if (rot === "mais avaliações que você") return { ...base, familia: "avaliacoes", dor: `Na hora de comparar, quem tem mais avaliações parece mais seguro: o ${cl} escolhe o outro.`, lacuna: "o primeiro colocado no Google Maps tem muito mais avaliações", pergunta: P_AVAL };
    if (rot === "dos primeiros do Maps") return { ...base, familia: "busca", dor: `Quem procura ${segMin} no Maps clica nos primeiros que aparecem.`, lacuna: "não aparece entre os primeiros do Google Maps", pergunta: P_MAPS };
    if (/^no Maps para/.test(rot)) return { ...base, familia: "busca", dor: `Quem procura ${segMin} no Maps clica nos primeiros que aparecem.`, lacuna: `aparece em ${val} no Google Maps`, pergunta: P_MAPS };
    if (rot === "nota alta, mas pouco vista") return { ...base, familia: "busca", dor: "A reputação é boa, mas quem procura não chega até ela.", lacuna: `tem nota ${val} no Google, mas aparece ${pos !== null ? `em ${pos}º` : "depois dos concorrentes"} no Maps`, pergunta: P_MAPS };
    if (rot === "concorrentes já têm site") return { ...base, familia: "site", dor: "Quem chega pelo Google não tem onde confirmar que vale a pena e marcar.", lacuna: "não tem site próprio, e os concorrentes têm", pergunta: P_SEM_SITE };
    if (rot === "sem postar no Instagram" || rot === "sem um Reels novo") return { ...base, familia: "instagram", dor: "Perfil parado passa a impressão de negócio parado para quem chega agora.", lacuna: `o Instagram está ${val} ${rot}`, pergunta: `"Com que frequência você consegue postar? O que te impede de postar mais?"` };
    if (/sem resposta$/.test(rot)) return { ...base, familia: "avaliacoes", dor: `Todo ${cl} novo lê as críticas antes de decidir. Sem resposta, a crítica fala sozinha.`, lacuna: `há ${val} ${rot} no Google`, pergunta: P_RESP };
    if (rot === "das avaliações respondidas") return { ...base, familia: "avaliacoes", dor: "O Google e quem está decidindo valorizam quem responde.", lacuna: `só ${val} das avaliações do Google têm resposta`, pergunta: P_RESP };
    if (rot === "posts sem nenhum comentário") return { ...base, familia: "instagram", dor: DOR_INSTA, lacuna: "os posts do Instagram quase não geram conversa", pergunta: P_INSTA };
    if (rot === "entre o interesse e o WhatsApp") return { ...base, familia: "instagram", dor: "Cada passo a mais até o WhatsApp faz parte das pessoas desistir.", lacuna: "há um clique a mais entre o Instagram e o WhatsApp", pergunta: `"Quem clica no link da sua bio chega até o WhatsApp? Você sabe quantos desistem no caminho?"` };
    if (rot === "para responder um cliente novo") return { ...base, familia: "atendimento", dor: `O ${cl} chama dois ou três lugares e fecha com quem responde primeiro.`, lacuna: "a resposta a quem chama ainda demora", pergunta: `"O que acontece com quem manda mensagem e espera a resposta?"` };
    if (rot === "IAs recomendam você") {
      const nenhuma = /^0 de/.test(val);
      return { ...base, familia: "ia", dor: DOR_IA,
        lacuna: nenhuma ? "quando alguém pede indicação a uma IA, ela cita outros nomes" : `só ${val} IAs testadas citam ${negocio} quando alguém pede indicação`,
        pergunta: nenhuma ? `"Já pediu ao ChatGPT ou ao Gemini uma indicação de ${segMin} em ${cidade}? No nosso teste, nenhuma IA citou ${negocio}."`
          : `"Já pediu a uma IA uma indicação de ${segMin} em ${cidade}? No nosso teste: ${semPonto(tx)}."` };
    }
    return { ...base, familia: `rev:${rot}`, dor: `Confirme na reunião se é aqui que ele perde ${cls}.`, lacuna: "", pergunta: "" };
  };

  // área de nota baixa -> item. A lacuna é neutra ("o ponto mais fraco é X"): a nota diz que algo vai mal, não o quê.
  const daArea = (ar: any, reserva = false): Item => {
    const ch = txt(ar.chave), nome = txt(ar.nome);
    const familia = ch.startsWith("ig_") || ch === "instagram" ? "instagram" : ch || txt(ar.grupo);
    const DOR_AREA: Record<string, string> = {
      google_perfil: "É onde quem procura no Maps confere se vale a pena chamar.",
      avaliacoes: "Na hora de comparar, a nota e o número de avaliações pesam na escolha.",
      busca: `Quem procura ${segMin} no Maps clica nos primeiros que aparecem.`,
      site: siteFora ? "O site estava fora do ar no teste: quem chega pelo Google pode não conseguir abrir." : s?.tem_site ? "É onde quem chega pelo Google confirma que vale a pena e marca." : "Quem chega pelo Google não tem onde confirmar que vale a pena e marcar.",
      conexao: "Quem passa de um canal para o outro se perde no caminho.",
      ia: "Cada vez mais gente pede indicação a uma IA antes de procurar no Google.",
      tiktok: `Perde alcance com quem ainda não conhece ${negocio}.`,
      atendimento: `É o que decide se quem chamou vira ${cl}.`,
      instagram: DOR_INSTA,
    };
    const PERG_AREA: Record<string, string> = {
      google_perfil: `"Quando alguém procura ${segMin} em ${cidade} no Maps, o que você acha que essa pessoa vê primeiro?"`,
      avaliacoes: P_AVAL, busca: P_MAPS,
      site: s?.tem_site ? `"Quem chega ao seu site faz o quê depois: chama no WhatsApp, marca ou sai?"` : P_SEM_SITE,
      conexao: `"Quem te acha no Google ou no Instagram consegue chegar fácil ao WhatsApp?"`,
      ia: `"Já pediu a uma IA uma indicação de ${segMin} em ${cidade}? Viu quem ela cita?"`,
      tiktok: `"Quem ainda não te conhece chega até você por onde?"`,
      atendimento: `"O que acontece entre a primeira mensagem e o atendimento marcado?"`,
      instagram: ig?.encontrado ? P_INSTA : "",
    };
    return {
      achado: `${nome} (nota ${nota1(ar.nota)}): ${txt(ar.encontrei)}`, familia,
      dor: reserva ? `Está bom, mas é o ponto mais fraco dos canais: confirme se é aqui que ele perde ${cls}.` : DOR_AREA[familia] || `Confirme na reunião se é aqui que ele perde ${cls}.`,
      lacuna: reserva ? "" : `o ponto mais fraco é ${nome.toLowerCase()} (nota ${nota1(ar.nota)})`,
      pergunta: reserva ? "" : PERG_AREA[familia] || "", reserva,
    };
  };

  const itens: Item[] = [];
  for (const rv of Array.isArray(a.revelacoes) ? a.revelacoes : []) { const it = daRevelacao(rv); if (it.achado.trim()) itens.push(it); }
  const areas: any[] = (Array.isArray(a.plano_interno?.areas) ? a.plano_interno.areas : []).filter((x: any) => num(x?.nota) !== null);
  // TikTok não pesa na nota geral: entra só depois das outras áreas
  const porNota = [...areas].sort((x, y) => (Number(x.grupo === "tiktok") - Number(y.grupo === "tiktok")) || (x.nota - y.nota));
  for (const ar of porNota.filter((x) => x.nota < 6)) {
    const it = daArea(ar);
    // a mesma lacuna já veio numa revelação (ou numa área do mesmo canal): não repete
    if (!itens.some((i) => i.familia === it.familia)) itens.push(it);
  }
  if (!itens.length && porNota.length) itens.push(daArea(porNota[0], true));
  if (!itens.length) itens.push({ achado: "Diagnóstico sem dados suficientes nesta área: confirmar na reunião.", dor: `Pergunte onde ele sente que perde mais ${cls}.`, lacuna: "", pergunta: "", familia: "vazio", reserva: true });
  const achados = itens.slice(0, 5);

  // ---------------- tese provável
  const OBJ: Record<string, string> = { clientes: `trazer mais ${cls} novos`, ticket: `vender mais para cada ${cl}`, fidelizar: `fazer o ${cl} voltar mais vezes`, organizar: "organizar o atendimento", marca: "ter uma marca mais profissional" };
  const ORIG_TESE: Record<string, string> = { indicacao: "Hoje depende de indicação, que não se controla", instagram: "Hoje depende do Instagram, que muda o alcance sem aviso", google: `Hoje os ${cls} vêm do Google`, passagem: "Hoje depende de quem passa na frente", anuncios: "Hoje depende de anúncios pagos" };
  // a lacuna é a do achado principal: as revelações vêm ordenadas por peso; depois, a área de nota mais baixa
  const principal = itens.find((i) => !i.reserva && i.lacuna);
  const lacuna = semGoogle ? "não aparece no Google Maps, onde a maioria procura"
    : principal ? principal.lacuna
    : s && !s.tem_site ? "não tem site próprio para receber quem chega do Google"
    : "os canais já estão em bom nível: o ganho está em transformar quem chega em agenda";
  // sem objetivo no quiz, não supõe um
  const meio = OBJ[r.objetivo] ? `O objetivo é ${OBJ[r.objetivo]} nos próximos 90 dias, e hoje ${lacuna}.` : `Pelo diagnóstico, ${lacuna}.`;
  const tese = `${ORIG_TESE[r.origem_clientes] ? ORIG_TESE[r.origem_clientes] + ". " : ""}${meio} ` +
    `O trabalho é fazer quem procura ${segMin} em ${cidade} encontrar e escolher ${negocio}. Confirme na reunião antes de propor.`;

  // ---------------- roteiro
  const roteiro = [
    { etapa: "Abertura", minutos: "0–3", foco: "Agenda da reunião e permissão para perguntar." },
    { etapa: "S · Situação", minutos: "3–7", foco: `Como os ${cls} chegam, quantos atende e o valor médio de um ${cl}.` },
    { etapa: "P · Problema", minutos: "7–13", foco: `Onde trava: falta de ${cls} novos, ${cl} que pergunta e some, ou falta de tempo.` },
    { etapa: "I · Implicação", minutos: "13–19", foco: "Fazer a conta em voz alta." },
    { etapa: "N · Necessidade", minutos: "19–23", foco: "O lead diz o valor de resolver." },
    { etapa: "Diagnóstico + fechamento", minutos: "23–30", foco: "3 achados, a tese e o próximo passo com data." },
  ];
  const abertura = `"${primeiro}, obrigado pelo horário. É uma conversa rápida e sem compromisso: te faço algumas perguntas, te mostro o que vi nos canais de ${negocio} e vemos se faz sentido seguir. Pode ser?"`;

  // ---------------- S · Situação
  const S: string[] = [];
  S.push(ORIGEM[r.origem_clientes]
    ? `"No diagnóstico você disse que a maior parte dos ${cls} vem de ${ORIGEM[r.origem_clientes]}. Isso ainda vale? Quanto vem de cada canal?"`
    : `"De onde vêm os seus ${cls} hoje: indicação, Instagram, Google, quem passa na frente?"`);
  S.push(`"Quantos ${cls} você atende por semana? Tem horário sobrando ou fila?"`);
  S.push(`"Qual o valor médio de um ${cl}? E quantas vezes, em média, ele volta?"`);
  S.push(TEMPO[r.tempo_resposta]
    ? `"Você comentou que responde mensagem nova ${TEMPO[r.tempo_resposta]}. Quem responde: você ou alguém da equipe?"`
    : `"Quem responde as mensagens novas, e em quanto tempo?"`);
  S.push(INVESTE[r.investimento]
    ? `"Hoje você ${INVESTE[r.investimento]}. O que já tentou e o que deu resultado?"`
    : `"O que você já tentou em marketing e o que deu resultado?"`);

  // ---------------- P · Problema
  const P: string[] = [`"O que mais te incomoda hoje: falta de ${cls} novos, ${cl} que pergunta e some, ou falta de tempo para dar conta?"`];
  if (txt(r.desafio)) P.push(`"Você escreveu que o maior desafio é '${semPonto(txt(r.desafio))}'. Me conta mais: desde quando?"`);
  for (const it of achados) { const q = it.pergunta; if (q && !P.includes(q) && P.length < 5) P.push(q); }
  if (P.length < 2) P.push(`"Onde você sente que perde mais ${cls}: antes de te encontrarem ou depois que chamam?"`);

  // ---------------- I · Implicação
  const I: string[] = [`"Se continuar assim mais seis meses, o que acontece com a agenda e com a sua renda?"`];
  const ORIG_I: Record<string, string> = {
    indicacao: `"Se as indicações caírem num mês fraco, de onde vêm os próximos ${cls}?"`,
    instagram: `"Se o Instagram entregar menos os seus posts, o que acontece com a agenda?"`,
    anuncios: `"Se você parar os anúncios, quanto cai?"`,
    passagem: `"E quem não passa na frente? Como essa pessoa te encontra?"`,
    google: `"Se um concorrente passar você no Maps, quantos ${cls} você deixa de receber?"`,
  };
  if (ORIG_I[r.origem_clientes]) I.push(ORIG_I[r.origem_clientes]);
  if (r.tempo_resposta === "demora" || r.tempo_resposta === "mesmo_dia") I.push(`"Quantas pessoas você acha que desistem enquanto esperam a resposta?"`);
  I.push(`"Quantos ${cls} por mês você acha que procuram ${segMin} em ${cidade} e acabam fechando com outro?"`);
  const conta = {
    linhas: [
      { rotulo: `${Cls} perdidos por mês`, valor: "___" },
      { rotulo: `Valor médio de um ${cl}`, valor: "R$ ___" },
      { rotulo: `Perdido por mês (${cls} × valor)`, valor: "R$ ___" },
      { rotulo: "Em 12 meses", valor: "R$ ___" },
    ],
    dica: "Use os números que ele disser na Situação. Faça a conta em voz alta e deixe ele confirmar o resultado.",
  };

  // ---------------- N · Necessidade de solução
  const N_OBJ: Record<string, string> = {
    clientes: `"Se chegassem mais ${cls} novos por mês, quantos a sua agenda ainda comporta?"`,
    ticket: `"Se cada ${cl} fechasse um serviço a mais, quanto isso somaria no mês?"`,
    fidelizar: `"Se cada ${cl} voltasse uma vez a mais por ano, quanto isso representaria?"`,
    organizar: `"Quanto tempo por semana você ganharia se o atendimento e a agenda andassem sem depender de você?"`,
    marca: `"O que mudaria se quem te encontra entendesse, em segundos, por que escolher você?"`,
  };
  const N: string[] = [];
  if (N_OBJ[r.objetivo]) N.push(N_OBJ[r.objetivo]);
  N.push(`"O que mudaria para você se quem procura ${segMin} em ${cidade} encontrasse ${negocio} primeiro?"`);
  // mostrar avaliações é depoimento: vedado pelo conselho, não sugere; condicionado, lembra da autorização
  if (g?.encontrado && gAval !== null && gAval >= 10 && gNota !== null && gNota >= 4.5 && et?.depoimentos !== "vedado")
    N.push(`"Se as suas ${fmt(gAval)} avaliações nota ${nota1(gNota)} aparecessem no Instagram e no site${et?.depoimentos === "condicionado" ? ` (com autorização por escrito de cada ${cl})` : ""}, isso ajudaria a fechar?"`);
  N.push(`"Se a gente resolvesse isso nos próximos 90 dias, quanto isso valeria para você?"`);

  // ---------------- objeções
  const objecoes: GuiaSpin["objecoes"] = [];
  if (r.investimento === "nada") {
    if (r.disposto_investir === "depende") objecoes.push({ objecao: `"Só invisto se tiver retorno."`, resposta: `"Faz todo sentido. Por isso a conta que fizemos: com ___ ${cls} a mais por mês, o investimento se paga. Começamos pelo que traz retorno mais rápido."` });
    else objecoes.push({ objecao: `"Agora não tenho verba para marketing."`, resposta: `"Entendo. Parte do plano custa só tempo: começamos por ela e você vê o resultado antes de investir."` });
  } else if (r.investimento) {
    objecoes.push({ objecao: `"Já tenho alguém cuidando."`, resposta: `"Eles executam. Eu olho para o que os seus canais dizem para quem chega, e o diagnóstico mostrou onde isso trava." Não critique quem cuida hoje.` });
  }
  if (r.origem_clientes === "indicacao") objecoes.push({ objecao: `"A indicação já me basta."`, resposta: `"Ótimo, é prova de que o seu trabalho é bom. Mas indicação não se controla: num mês fraco, a agenda cai. A ideia é ter um canal que é seu."` });
  else if (r.origem_clientes === "instagram") objecoes.push({ objecao: `"O Instagram já me traz ${cls}."`, resposta: `"Ótimo. Mas o alcance muda sem aviso. A ideia é levar quem te acha no Instagram e no Google para um caminho que é seu."` });
  objecoes.push({ objecao: `"Quanto custa?"`, resposta: `Ancore na conta: "Pelo que você me disse, ___ ${cls} a mais por mês já são R$ ___..."` });
  objecoes.push({ objecao: `"Vou pensar."`, resposta: `"O que você quer avaliar? Já mando isso na proposta." Marque a data na hora.` });
  objecoes.push({ objecao: `"Não tenho tempo para isso."`, resposta: `"Por isso a gente executa. De você, só precisamos de uma conversa rápida por semana para aprovar."` });

  const fechamento = `"${primeiro}, pelo que você me trouxe, o problema não é a qualidade do seu trabalho. É que os seus canais ainda não mostram isso para quem procura ${segMin} em ${cidade}. Posso te apresentar o plano na [dia], às [hora]?"`;

  // ---------------- regras
  const regras = ["Não criticar quem cuida do marketing hoje.", `Não prometer número de ${cls} nem de faturamento.`];
  if (et) {
    const cons = txt(et.conselho) || "conselho profissional";
    if (et.preco && et.preco !== "livre") regras.push(`Não sugerir divulgar preço como propaganda (${cons}).`);
    if (et.depoimentos === "vedado") regras.push(`Não sugerir depoimentos de ${cls} (${cons}).`);
    else if (et.depoimentos === "condicionado") regras.push(`Depoimento de ${cl} só com autorização por escrito (${cons}).`);
    if (et.antes_depois === "vedado") regras.push(`Não sugerir fotos de antes e depois (${cons}).`);
    else if (et.antes_depois === "condicionado") regras.push(`Antes e depois só nas condições do ${cons}.`);
    if (txt(et.obrigatorio)) regras.push(`Em qualquer anúncio: ${semPonto(txt(et.obrigatorio))}.`);
  }
  regras.push("Sair com data e hora marcadas.");

  // os ids são a chave das anotações salvas no banco: não mudar (o texto do rótulo pode mudar)
  const anotacoes: GuiaSpin["anotacoes"] = [
    { id: "por_semana", rotulo: `${Cls} por semana · horários livres ou fila` },
    { id: "valor_medio", rotulo: `Valor médio de um ${cl}` },
    { id: "origem", rotulo: `De onde vêm os ${cls}` },
    { id: "dor", rotulo: `Dor principal (falta de ${cls}, conversão ou tempo)` },
    { id: "tentou", rotulo: "O que já tentou em marketing" },
    { id: "proximo", rotulo: "Próximo passo (data / hora)" },
  ];

  return {
    titulo: `Guia SPIN · ${negocio}`,
    subtitulo: `${seg} · ${cidade} · Reunião de 30 min`,
    objetivo: [
      `Descobrir a dor real: falta de ${cls} novos, ${cl} que pergunta e some, ou falta de tempo para crescer.`,
      "Fazer o lead dizer quanto essa dor custa por mês.",
      "Sair com o próximo passo marcado (data e hora).",
    ],
    ficha, achados: achados.map(({ achado, dor }) => ({ achado, dor })), tese, roteiro, abertura,
    perguntas: [
      { letra: "S", titulo: "Situação · 3–7 min · só o essencial", itens: S },
      { letra: "P", titulo: "Problema · 7–13 min · descubra qual é a dor dele", itens: P },
      { letra: "I", titulo: "Implicação · 13–19 min · transforme em dinheiro", itens: I },
      { letra: "N", titulo: "Necessidade de solução · 19–23 min · ele precisa dizer o valor", itens: N },
    ],
    conta, objecoes: objecoes.slice(0, 6), fechamento, regras, anotacoes,
  };
}

// para o ?interno: se o guia falhar (ex.: o formato do diagnóstico mudou), o plano continua abrindo, só sem o botão do guia
export function guiaSpinSeguro(e: EntradaSpin): GuiaSpin | null {
  try { return montarGuiaSpin(e); } catch (err) { console.error("guia SPIN:", err instanceof Error ? err.message : err); return null; }
}
