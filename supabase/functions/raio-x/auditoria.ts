// Regras da auditoria do Diagnóstico MK.
// Tudo aqui é calculado a partir dos dados da Apify e das respostas do quiz:
// notas de 0 a 10, os textos "O que encontrei" e "O que fazer" e o plano de ação.
// Nenhuma IA: os mesmos dados sempre geram o mesmo relatório.
import { guiaDaAcao } from "./playbook.ts";

export type Faixa = "bom" | "razoavel" | "atencao" | "ruim" | "cinza";
export type Area = {
  chave: string;
  grupo: "instagram" | "google" | "site" | "tiktok" | "atendimento" | "ia";
  nome: string;
  nota: number | null;
  faixa: Faixa;
  rotulo: string;
  encontrei: string;
  fazer: string;
};
export type Prazo = "Hoje" | "Esta semana" | "7 dias" | "15 dias" | "Mensal";
export type Acao = { titulo: string; motivo: string; prioridade: "Alta" | "Média"; prazo: Prazo; peso: number; area: string; entrega?: string };

// A entrega de cada ação, escrita para aquela ação (o começo do título identifica qual é).
const ENTREGA_ACAO: [RegExp, string][] = [
  [/^Criar o Instagram profissional/, "Criamos o perfil do zero: nome, bio, visual e link direto para o WhatsApp, com os primeiros posts já no ar."],
  [/^Deixar o Instagram público/, "Ajustamos a conta hoje e deixamos o perfil pronto para ser encontrado, com categoria e botões de contato."],
  [/^Postar 3 vezes por semana/, "Planejamos o mês inteiro de posts, produzimos e publicamos nos dias fixos, e você só aprova."],
  [/^Publicar 2 Reels/, "Roteirizamos, gravamos ou editamos 2 Reels por semana, com gancho nos primeiros segundos e legenda na tela."],
  [/^Fixar o Reels mais visto/, "Escolhemos o Reels de maior alcance e montamos a vitrine do topo do perfil em volta dele."],
  [/^Puxar conversa nos posts/, "Criamos as perguntas e as chamadas que geram comentário, e respondemos cada um na primeira hora."],
  [/^Colocar uma chamada para ação/, "Escrevemos todas as legendas, cada uma com uma chamada única para agendar ou chamar no WhatsApp."],
  [/^Colocar um link direto para o WhatsApp na bio/, "Configuramos o link da bio com mensagem pronta, para quem gostar do perfil chamar com um toque."],
  [/^Trocar o agregador de links/, "Substituímos o agregador por um link direto para o WhatsApp ou para a agenda, medindo os cliques."],
  [/^Reescrever nome e bio/, "Reescrevemos nome e bio com o termo que as pessoas buscam, a cidade e uma chamada clara para agendar."],
  [/^Mudar o Instagram para conta profissional/, "Convertemos e configuramos a conta, ativando categoria, botões de contato e métricas de alcance."],
  [/^Fixar 3 posts que vendem/, "Criamos os 3 posts fixados: quem somos, resultado de cliente e o conteúdo de maior alcance."],
  [/^Criar os destaques/, "Desenhamos e publicamos os destaques que respondem preço, resultado, depoimentos e como agendar."],
  [/^Publicar 1 resultado ou depoimento/, "Coletamos, editamos e publicamos 1 prova por semana (antes e depois ou depoimento), já com a autorização do cliente."],
  [/^Criar e verificar o Perfil da Empresa/, "Criamos o Perfil da Empresa, cuidamos da verificação e já o entregamos completo, com categoria, fotos e horário."],
  [/^Corrigir o status de/, "Corrigimos o status junto ao Google e conferimos que a empresa volta a aparecer como aberta."],
  [/^Reivindicar o Perfil/, "Reivindicamos o perfil em seu nome e assumimos o controle de fotos, horário e respostas."],
  [/^Ligar o site ou o WhatsApp ao Perfil/, "Ligamos o WhatsApp e o site ao perfil, com link rastreado para você ver quantos chamaram pelo Maps."],
  [/^Subir de 10 a 15 fotos/, "Selecionamos, tratamos e publicamos as fotos de fachada, ambiente, equipe e trabalhos que fazem o cliente escolher você."],
  [/^Responder as avaliações negativas/, "Respondemos cada crítica com o tom certo, transformando a reclamação em prova de cuidado."],
  [/^Pedir avaliação no Google/, "Montamos o fluxo que manda o link da avaliação por WhatsApp logo depois de cada atendimento, para o volume crescer toda semana."],
  [/^Voltar a receber avaliações/, "Reativamos o fluxo de pedido de avaliação e acompanhamos o ritmo de novas avaliações por semana."],
  [/^Responder todas as avaliações/, "Respondemos todas as avaliações, as antigas e as novas, com a voz da sua marca."],
  [/^Recuperar a nota do Google/, "Montamos um plano de recuperação: tratamos as críticas, ativamos clientes satisfeitos a avaliar e subimos a média."],
  [/^Entrar no top 3 do Google Maps/, "Rodamos o plano de visibilidade local (perfil, avaliações e conteúdo) e medimos a posição todo mês até chegar ao top 3."],
  [/^Criar um site próprio/, "Criamos o seu site, rápido no celular, com serviços, preços, fotos, mapa e botões de WhatsApp e agendamento."],
  [/^Colocar o site de volta no ar/, "Diagnosticamos a queda, recolocamos o site no ar e deixamos o monitoramento ligado."],
  [/^Colocar botão de WhatsApp/, "Instalamos o botão de WhatsApp com mensagem pronta e medimos os cliques."],
  [/^Adaptar o site para celular/, "Refazemos o layout para o celular, que é de onde vem a maioria das buscas locais."],
  [/^Ativar o HTTPS/, "Ativamos o certificado de segurança e conferimos todas as páginas."],
  [/^Instalar Google Analytics/, "Instalamos a medição e o rastreio de conversão, e você passa a ver quantos clientes chegam pelo site."],
  [/^Colocar agendamento online/, "Implantamos o agendamento online no site e na bio, para marcar na hora, a qualquer horário."],
  [/^Ligar Instagram, Google e site/, "Ligamos Instagram, Google e site num caminho único até o seu WhatsApp, sem cliente se perdendo no meio."],
  [/^Postar no TikTok/, "Adaptamos os seus Reels para o TikTok e publicamos por você, sem trabalho extra."],
  [/^Aparecer nas respostas das IAs/, "Trabalhamos o que as IAs leem para recomendar empresas (Perfil do Google, avaliações, site com dados estruturados e menções em guias da cidade) e medimos todo mês em quantas você aparece."],
  [/^Ativar resposta automática/, "Configuramos o WhatsApp Business com saudação, respostas rápidas e organização das conversas."],
  [/^Trocar o "impulsionar"/, "Estruturamos anúncios de mensagem para quem está perto e acompanhamos o custo por conversa."],
  [/^Testar anúncios de mensagem/, "Montamos uma campanha de teste com verba pequena e mostramos quantas conversas ela traz."],
];

// O que a Maranata faz em cada área. É isso que aparece no lugar de "passo a passo": o relatório mostra o problema,
// o que ele custa e que a Maranata resolve, em vez de ensinar o lead a fazer sozinho.
const ENTREGA: Record<string, string> = {
  instagram: "Criamos o Instagram profissional da empresa, com bio, visual e link direto para o WhatsApp, já pronto para atrair clientes.",
  ig_frequencia: "Cuidamos do calendário e da produção dos posts do mês inteiro, para o perfil nunca parar e você seguir focado no atendimento.",
  ig_formatos: "Roteirizamos, gravamos e editamos os Reels que alcançam gente nova da sua cidade, o formato que mais cresce hoje.",
  ig_engajamento: "Criamos posts que geram conversa e cuidamos das respostas, transformando seguidor em mensagem no seu WhatsApp.",
  ig_legendas: "Escrevemos todas as legendas, cada uma com a chamada certa para agendar ou chamar no WhatsApp.",
  ig_link: "Configuramos o link da bio direto para o seu WhatsApp ou agenda, com mensagem pronta, sem clique sobrando no caminho.",
  ig_bio: "Reescrevemos nome e bio para a empresa ser encontrada na busca e para quem chega saber na hora o que fazer.",
  ig_conta: "Deixamos a conta profissional configurada, com categoria, botões de contato e estatísticas ativos.",
  ig_fixados: "Montamos os posts fixados que apresentam a empresa, mostram resultado e levam para o seu WhatsApp.",
  ig_destaques: "Criamos e mantemos os destaques que respondem as dúvidas do cliente antes mesmo dele chamar.",
  ig_prova: "Produzimos e publicamos resultados e depoimentos de clientes toda semana, com a autorização deles.",
  google_perfil: "Otimizamos o seu Perfil da Empresa de ponta a ponta (categoria, fotos, horário, links e posts) para subir no Maps.",
  avaliacoes: "Montamos o processo que traz avaliações novas toda semana e respondemos cada uma, com o tom da sua marca.",
  busca: "Trabalhamos perfil, avaliações e conteúdo local para levar a empresa ao top 3 do Maps na sua cidade.",
  site: "Criamos (ou refazemos) o seu site rápido no celular, com serviços, prova, mapa e botões de WhatsApp e agenda.",
  conexao: "Ligamos Instagram, Google e site num caminho único até o seu WhatsApp, sem cliente se perdendo no meio.",
  tiktok: "Adaptamos os seus Reels para o TikTok e cuidamos da frequência, sem trabalho extra para você.",
  ia: "Trabalhamos o que as IAs leem para recomendar empresas: Perfil do Google, avaliações, site com dados estruturados e menções em sites e guias da cidade, e medimos todo mês se você passou a aparecer.",
  atendimento: "Configuramos o WhatsApp Business com respostas rápidas e agendamento online, e rodamos anúncios de mensagem para quem está perto.",
};

export const ROTULOS_RESPOSTAS: Record<string, Record<string, string>> = {
  tem_google: { link: "Informou o link do perfil", nao_sei: "Não sabia o link", nao: "Diz que não tem perfil" },
  origem_clientes: { indicacao: "Indicação de outros clientes", instagram: "Instagram", google: "Google e Google Maps", passagem: "Pessoas que passam na frente", anuncios: "Anúncios pagos" },
  agendamento: { whatsapp: "WhatsApp, um a um", telefone: "Telefone", sistema: "Sistema de agendamento online", presencial: "Só presencialmente" },
  responde_avaliacoes: { sempre: "Sempre", as_vezes: "Às vezes", nunca: "Nunca", nao_sei: "Não sei" },
  anuncios: { nao: "Não investe", parei: "Já investiu e parou", impulsiono: "Impulsiona posts", campanhas: "Campanhas estruturadas" },
  mede_resultados: { sim: "Acompanha", mais_ou_menos: "Tem uma ideia", nao: "Não sabe" },
  tempo_resposta: { "5min": "Até 5 minutos", "1h": "Até 1 hora", mesmo_dia: "No mesmo dia", demora: "Às vezes demora mais" },
  investimento: { nada: "Nada por enquanto", impulsiono: "Só impulsiona posts", ate_500: "Até R$ 500", "500_2000": "R$ 500 a R$ 2 mil", mais_2000: "Mais de R$ 2 mil" },
  disposto_investir: { nao: "Por enquanto, não", ate_300: "Sim, até R$ 300/mês", "300_1000": "Sim, R$ 300 a 1 mil/mês", "1000_mais": "Sim, mais de R$ 1 mil/mês", depende: "Depende do retorno" },
  faturamento: { ate_10k: "Até R$ 10 mil", "10_30k": "R$ 10 a 30 mil", "30_100k": "R$ 30 a 100 mil", "100k_mais": "Acima de R$ 100 mil" },
  objetivo: { clientes: "Mais clientes novos", ticket: "Vender mais para cada cliente", fidelizar: "Cliente voltando mais vezes", organizar: "Atendimento organizado", marca: "Uma marca mais profissional" },
};

const FRASE: Record<string, Record<string, string>> = {
  origem: { indicacao: "indicação de outros clientes", instagram: "Instagram", google: "Google e Google Maps", passagem: "pessoas que passam na frente", anuncios: "anúncios pagos" },
  agenda: { whatsapp: "pelo WhatsApp, com você respondendo um a um", telefone: "por telefone", sistema: "por um sistema de agendamento online", presencial: "só presencialmente" },
  tempo: { "5min": "em até 5 minutos", "1h": "em até 1 hora", mesmo_dia: "no mesmo dia", demora: "às vezes depois de mais de um dia" },
  anuncios: { nao: "não investe", parei: "já investiu e parou", impulsiona: "impulsiona posts", impulsiono: "impulsiona posts", campanhas: "faz campanhas estruturadas" },
  mede: { sim: "acompanha os números", mais_ou_menos: "tem uma ideia, mas não mede", nao: "ainda não sabe" },
  investe: { nada: "ainda não investe em marketing", impulsiono: "só impulsiona posts de vez em quando", ate_500: "investe até R$ 500 por mês", "500_2000": "investe de R$ 500 a R$ 2 mil por mês", mais_2000: "investe mais de R$ 2 mil por mês" },
};
const ROTULO: Record<Faixa, string> = { bom: "Bom", razoavel: "Razoável", atencao: "Atenção", ruim: "Ruim", cinza: "Não analisado" };
export const faixaDe = (n: number | null): Faixa => n === null ? "cinza" : n >= 8 ? "bom" : n >= 6 ? "razoavel" : n >= 4 ? "atencao" : "ruim";

// pesos na nota geral
const PESO: Record<string, number> = {
  google_perfil: 1.4, avaliacoes: 1.4, busca: 1.2, site: 1.4, conexao: 0.8, atendimento: 1.0, tiktok: 0.5,
  ig_frequencia: 0.6, ig_formatos: 0.5, ig_engajamento: 0.5, ig_legendas: 0.4, ig_link: 0.5, ig_bio: 0.4,
  ig_conta: 0.3, ig_fixados: 0.3, ig_destaques: 0.3, ig_prova: 0.4, instagram: 1.5, ia: 0.8,
};
const ORDEM_PRAZO: Record<Prazo, number> = { "Hoje": 0, "Esta semana": 1, "7 dias": 2, "15 dias": 3, "Mensal": 4 };

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("pt-BR"));
const dec = (n: number | null | undefined, c = 1) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }));
const pl = (n: number, um: string, varios: string) => `${fmt(n)} ${n === 1 ? um : varios}`;
const vb = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const clamp10 = (n: number) => Math.max(0, Math.min(10, Math.round(n)));
const juntar = (xs: string[]) => xs.length <= 1 ? (xs[0] || "") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`;
const minus = (n: string) => (/^(Instagram|TikTok|Google)/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1));
const sem = (s: string) => s.replace(/\s+/g, " ").trim();

// ======================= ÉTICA PROFISSIONAL =======================
// Profissões com conselho de classe têm regras próprias de publicidade. Cada regra abaixo foi conferida no texto
// oficial da norma do conselho (dezembro/2026), com o artigo citado. Onde o código não regula um tema, o campo
// fica "livre" e o relatório segue a recomendação padrão. Normas mudam: revisar quando o conselho publicar nova regra.
type Nivel3 = "vedado" | "condicionado" | "livre";
export type Etica = {
  id: string; profissao: string; conselho: string; norma: string; quem: string; registro: string;
  obrig: string;                      // o que o anúncio precisa trazer, com o dispositivo; "" se a norma não exige em anúncio
  depo: Nivel3; depoTxt: string;      // depoimentos e casos de clientes
  antes: Nivel3; antesTxt: string;    // antes e depois / imagem de resultado
  preco: Nivel3; precoTxt: string;    // preço, promoção, desconto, sorteio
  cta: Nivel3;                        // chamadas para ação: "vedado" (contratação), "condicionado" (sem apelo promocional), "livre"
  aval: boolean;                      // pode convidar clientes a avaliar no Google
  sigilo: boolean;                    // respostas públicas sem confirmar atendimento
  extra: string;                      // outras regras específicas, com dispositivo
};
const plq = (q: string) => (q === "tutor" ? "tutores" : q === "usuário" ? "usuários" : `${q}s`);
const ETICAS: [RegExp, Etica][] = [
  [/psicolog|neuropsicolog|psicoterap/, {
    id: "psicologia", profissao: "Psicologia", conselho: "CFP", norma: "Código de Ética do Psicólogo (com a Nota Técnica CFP 1/2022)", quem: "paciente", registro: "CRP",
    obrig: "nome completo, a palavra “psicóloga(o)” e o número do CRP (Código, art. 20; Res. CFP 003/2007, art. 53)",
    depo: "vedado", depoTxt: "depoimentos e fotos de pessoas atendidas não devem ser usados (Nota Técnica CFP 1/2022; Código, art. 2º, q)",
    antes: "vedado", antesTxt: "não se aplica: é vedado divulgar resultados de forma a expor pessoas (Código, art. 2º, q)",
    preco: "vedado", precoTxt: "preço, desconto, pacote, preço social, cupom, sorteio e “primeira consulta grátis” não podem ser usados como propaganda (Código, art. 20, d)",
    cta: "vedado", aval: false, sigilo: true,
    extra: "Psicologia: é vedado prever resultado, se autopromover ou ser sensacionalista (Código, art. 20, e, f, h) e induzir alguém a recorrer aos serviços (art. 2º, i).",
  }],
  [/odont|dentist|ortodon|implantodon|implante dentario/, {
    id: "odontologia", profissao: "Odontologia", conselho: "CFO", norma: "Código de Ética Odontológica (com a Res. CFO 196/2019)", quem: "paciente", registro: "CRO",
    obrig: "nome, a profissão (cirurgião-dentista) e o número do CRO, e na clínica também o responsável técnico (Código, art. 43), em cada publicação com imagem (Res. CFO 196/2019, art. 4º)",
    depo: "vedado", depoTxt: "identificar paciente só com consentimento e nunca para autopromoção (Código, art. 44, VI)",
    antes: "condicionado", antesTxt: "só no perfil do próprio cirurgião-dentista (não da clínica), com imagens de diagnóstico e de conclusão do tratamento, TCLE e nome e CRO na imagem, sem vídeo do procedimento (Res. CFO 196/2019, arts. 2º a 4º)",
    preco: "vedado", precoTxt: "preços, serviços gratuitos e formas de pagamento não podem constar na publicidade (Código, art. 44, I), e brinde, prêmio e sorteio são infração (art. 20, VIII, redação da Res. CFO 271/2025)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Odontologia: vedadas expressões de sensacionalismo, autopromoção, mercantilização ou promessa de resultado (Res. CFO 196/2019, art. 2º, §1º).",
  }],
  [/fonoaudi/, {
    id: "fonoaudiologia", profissao: "Fonoaudiologia", conselho: "CFFa", norma: "Código de Ética da Fonoaudiologia (Res. CFFa 640/2021)", quem: "paciente", registro: "CRFa",
    obrig: "nome, profissão e número do CRFa em anúncios e em qualquer mídia digital (art. 36)",
    depo: "condicionado", depoTxt: "caso ou imagem de paciente só com autorização por escrito (arts. 24, II, e 39, IV)",
    antes: "condicionado", antesTxt: "só com autorização por escrito e sem exagerar o quadro ou o resultado (arts. 11, IV, e 39, IV)",
    preco: "vedado", precoTxt: "preços, descontos e sorteios não podem ser anunciados, exceto na divulgação de cursos e palestras (art. 37, I)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Fonoaudiologia: vedado consultar, diagnosticar ou prescrever pelas redes (art. 37, II) e propor práticas infalíveis ou sensacionalistas (art. 11, VIII).",
  }],
  [/fisioterap|terapia ocupacional|pilates e fisio|pilates clinico|reabilitacao fisica/, {
    id: "fisioterapia", profissao: "Fisioterapia e Terapia Ocupacional", conselho: "COFFITO", norma: "Código de Ética da Fisioterapia e da TO (com a Res. COFFITO 532/2021)", quem: "paciente", registro: "CREFITO",
    obrig: "nome, profissão e número no CREFITO; em post com imagem, texto ou áudio de paciente, também a data (Res. COFFITO 532/2021, art. 4º)",
    depo: "condicionado", depoTxt: "depoimento, imagem ou carta de agradecimento de paciente só com autorização expressa por TCLE (Res. COFFITO 532/2021)",
    antes: "condicionado", antesTxt: "permitido com autorização formal prévia do paciente, sem identificá-lo (salvo autorização) e com imagem autêntica, sem filtro ou edição (Res. COFFITO 532/2021)",
    preco: "vedado", precoTxt: "divulgar honorários fora do local de atendimento ou como propaganda é infração (Código, art. 40, I; Res. COFFITO 391/2011)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Fisioterapia e TO: vedado prometer resultado infalível e usar expressões sensacionalistas (Res. COFFITO 532/2021, art. 3º).",
  }],
  [/enfermag|enfermeir/, {
    id: "enfermagem", profissao: "Enfermagem", conselho: "COFEN", norma: "Código de Ética da Enfermagem (com a Res. COFEN 554/2017)", quem: "paciente", registro: "COREN",
    obrig: "nome, número do COREN e categoria profissional (Res. COFEN 554/2017, art. 3º)",
    depo: "condicionado", depoTxt: "expor paciente para divulgar técnica ou resultado só com autorização expressa (Res. COFEN 554/2017, art. 4º, IV)",
    antes: "condicionado", antesTxt: "nunca como garantia de resultado e só com autorização expressa do paciente (Res. COFEN 554/2017, art. 4º, XIV)",
    preco: "condicionado", precoTxt: "a norma não trata de preço, mas veda divulgação sensacionalista e autopromoção para angariar clientela (Res. COFEN 554/2017, art. 2º)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Enfermagem: vedado prometer resultado sem comprovação científica (Res. COFEN 554/2017, art. 4º, VI), usar imagens sensacionalistas (VII) e dar consultoria pelas redes no lugar da consulta presencial (V).",
  }],
  [/zootecn/, {
    id: "zootecnia", profissao: "Zootecnia", conselho: "CFMV", norma: "Código de Ética do Zootecnista (com a Res. CFMV 1.649/2025)", quem: "cliente", registro: "CRMV",
    obrig: "nome e número do CRMV (Res. CFMV 1.649/2025, art. 4º)",
    depo: "condicionado", depoTxt: "repostar depoimento de cliente conta como publicação sua e não pode garantir resultado (Res. CFMV 1.649/2025, art. 5º)",
    antes: "livre", antesTxt: "",
    preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Zootecnia: vedada propaganda enganosa, sensacionalista ou que garanta resultado (Res. CFMV 1.649/2025, art. 6º).",
  }],
  [/veterin/, {
    id: "veterinaria", profissao: "Medicina Veterinária", conselho: "CFMV", norma: "Código de Ética do Médico-Veterinário (com a Res. CFMV 1.649/2025)", quem: "tutor", registro: "CRMV",
    obrig: "nome e número do CRMV do responsável técnico, no post ou na bio do perfil (Res. CFMV 1.649/2025, art. 4º, §3º)",
    depo: "condicionado", depoTxt: "repostar depoimento de tutor conta como publicação sua e não pode garantir resultado (Res. CFMV 1.649/2025, art. 5º); caso clínico ou foto do animal só com autorização do tutor (Código, art. 11, I)",
    antes: "condicionado", antesTxt: "só com finalidade educativa, autorização expressa do tutor e sem sensacionalismo (Manual de Publicidade do CFMV)",
    preco: "condicionado", precoTxt: "consulta, exame e vacina podem ser divulgados em termos discretos; procedimento que exige avaliação não pode ter valor divulgado, e serviço veterinário não pode ser promoção, gratuidade, brinde ou sorteio (Código, arts. 13 a 15; Res. CFMV 1.649/2025, art. 6º, V)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Veterinária: vedada propaganda sensacionalista, que garanta resultado ou anuncie tratamento sem comprovação científica (Res. CFMV 1.649/2025, art. 6º).",
  }],
  [/farmac/, {
    id: "farmacia", profissao: "Farmácia", conselho: "CFF", norma: "Código de Ética Farmacêutica (Res. CFF 724/2022)", quem: "cliente", registro: "CRF",
    obrig: "número de inscrição no CRF em toda divulgação profissional (Res. CFF 724/2022, art. 20, VI)",
    depo: "condicionado", depoTxt: "imagem ou depoimento de paciente só com autorização expressa e formal (art. 18, XL), nunca para prometer resultado (Res. CFF 658/2018, art. 5º)",
    antes: "condicionado", antesTxt: "só com autorização formal e sem prometer resultado (Res. CFF 658/2018, art. 5º, e)",
    preco: "condicionado", precoTxt: "preço de serviço não pode ser usado para captar clientela de forma abusiva (Res. CFF 658/2018, art. 5º, l); em medicamento, desconto exige informar o preço integral e medicamento não pode ser prêmio de sorteio (RDC Anvisa 96/2008, arts. 10 e 11)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Farmácia: medicamento de venda sob prescrição não pode ser anunciado ao público (RDC Anvisa 96/2008, art. 27) e são vedadas expressões como “o melhor” e “resultado garantido” (Res. CFF 658/2018, art. 5º, h).",
  }],
  [/nutri(cao|cionista|logo|rologia)|\bnutri\b/, {
    id: "nutricao", profissao: "Nutrição", conselho: "CFN", norma: "Código de Ética do Nutricionista (Res. CFN 599/2018)", quem: "paciente", registro: "CRN",
    obrig: "nome, profissão e número do CRN (art. 21)",
    depo: "vedado", depoTxt: "resultados de pacientes não podem ser divulgados, e depoimento com resultado pode gerar punição (art. 58)",
    antes: "vedado", antesTxt: "vedado mesmo com autorização do paciente, salvo em evento ou publicação científica (art. 58)",
    preco: "vedado", precoTxt: "honorários, promoções e sorteios não podem ser usados como publicidade (art. 57)",
    cta: "condicionado", aval: false, sigilo: true,
    extra: "Nutrição: vedado garantir resultado e usar mensagens sensacionalistas (art. 56) e associar a imagem a marcas de alimentos ou suplementos (art. 60). Atenção: o novo código (Res. CFN 856/2026) passa a valer em 23/01/2027.",
  }],
  [/biomedic|biomedico/, {
    id: "biomedicina", profissao: "Biomedicina", conselho: "CFBM", norma: "Código de Ética do Biomédico (Res. CFBM 330/2020)", quem: "paciente", registro: "CRBM",
    obrig: "nome, número do CRBM com a UF e as habilitações registradas (art. 9º; Res. CFBM 240/2014, art. 4º)",
    depo: "condicionado", depoTxt: "imagem de paciente só com autorização prévia e expressa (art. 11, c)",
    antes: "condicionado", antesTxt: "permitido com TCLE e as legendas “Esta imagem não representa, em hipótese alguma, garantia de resultado. Cada ser humano tem características anatômicas e fisiológicas únicas” e “divulgação autorizada pelo usuário” (art. 10, §1º, IV e V)",
    preco: "vedado", precoTxt: "pacotes, promoções, ofertas e preço usado para captar paciente são vedados (art. 11, b, parágrafo único, e l)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Biomedicina: vedadas expressões como “o melhor” e “resultado garantido” (art. 11, b) e vídeos que ensinem a técnica a leigos (art. 11, g).",
  }],
  [/advoc|advogad|juridic|previdenciar|trabalhista/, {
    id: "advocacia", profissao: "Advocacia", conselho: "OAB", norma: "Código de Ética e Disciplina da OAB (com o Provimento 205/2021)", quem: "cliente", registro: "OAB",
    obrig: "nome (ou o da sociedade de advogados) e o número de inscrição na OAB (Código, art. 44)",
    depo: "vedado", depoTxt: "resultados, decisões, casos concretos e listas de clientes não podem ser divulgados (Provimento 205/2021, arts. 4º, §2º, e 5º, §3º; Código, art. 42, IV)",
    antes: "vedado", antesTxt: "não se aplica: resultados não podem ser divulgados (Provimento 205/2021, art. 4º, §2º)",
    preco: "vedado", precoTxt: "honorários, formas de pagamento, gratuidade e descontos não podem ser citados (Provimento 205/2021, art. 3º, I)",
    cta: "vedado", aval: false, sigilo: true,
    extra: "Advocacia: chamadas para contratação (“contrate”, “me procure”) são vedadas, e contato e WhatsApp só de forma informativa (cartilha do Comitê Regulador; Provimento 205/2021, art. 4º, §3º); vedado prometer resultado, ostentar e usar expressões de autoengrandecimento (arts. 3º, IV, e 6º); impulsionar post é permitido se não for oferta de serviço (Anexo Único).",
  }],
  [/assistente social|assistentes sociais|servico social/, {
    id: "servico-social", profissao: "Serviço Social", conselho: "CFESS", norma: "Código de Ética do/a Assistente Social (Res. CFESS 273/1993)", quem: "usuário", registro: "CRESS",
    obrig: "número de registro no CRESS (art. 3º, b)",
    depo: "vedado", depoTxt: "o sigilo cobre tudo o que for conhecido no atendimento (arts. 15 a 18), então usuários não devem ser expostos",
    antes: "vedado", antesTxt: "não se aplica: vale o sigilo (arts. 15 a 18)",
    preco: "livre", precoTxt: "",
    cta: "condicionado", aval: false, sigilo: true,
    extra: "Serviço social: o código não tem capítulo de publicidade; vale o sigilo e a vedação de declarações falaciosas (art. 4º, i).",
  }],
  [/psiquiatr|medic|cardiolog|dermatolog|pediatr|ginecolog|urolog|ortoped|otorrino|endocrin|oftalmolog|clinica de olhos|gastroenterolog|neurolog|oncolog|nefrolog|hemodialise|obstetric|geriatr|cirurgia plastica|anestesi|clinica do sono|clinica de imagem|pronto atendimento|laboratorio|home care/, {
    id: "medicina", profissao: "Medicina", conselho: "CFM", norma: "Código de Ética Médica (com a Res. CFM 2.336/2023)", quem: "paciente", registro: "CRM",
    obrig: "nome, número do CRM, a palavra MÉDICO e, se anunciar especialidade, o número do RQE, na página principal do perfil (Res. CFM 2.336/2023, arts. 4º e 6º)",
    depo: "condicionado", depoTxt: "depoimentos devem ser sóbrios, sem adjetivos de superioridade nem promessa de resultado (art. 14, II, g); repostar elogio torna o conteúdo seu e não pode ser reiterado (art. 8º, §§3º e 4º)",
    antes: "condicionado", antesTxt: "só com finalidade educativa: texto com indicações e complicações, imagens também de resultados insatisfatórios, sem edição, sem identificar o paciente e com autorização (art. 14, II); paciente identificável não pode ser exibido, mesmo com autorização (Código, art. 75)",
    preco: "condicionado", precoTxt: "valor da consulta e formas de pagamento podem ser divulgados (art. 9º, VI), e descontos sem premiação ou venda casada (art. 9º, VIII); preço de procedimento não; sorteio e brinde são vedados (Código, art. 71)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Medicina: vedado garantir, prometer ou insinuar bons resultados e ser sensacionalista ou autopromocional (Res. CFM 2.336/2023, art. 11, XII e XVI).",
  }],
  [/contab|contador/, {
    id: "contabilidade", profissao: "Contabilidade", conselho: "CFC", norma: "Código de Ética do Contador (NBC PG 01)", quem: "cliente", registro: "CRC",
    obrig: "nome, categoria e número do CRC em todo anúncio, e na organização contábil também o CNPJ (item 4, r)",
    depo: "condicionado", depoTxt: "cliente só pode ser identificado ou listado com autorização dele (itens 5, o, e 6, d)",
    antes: "livre", antesTxt: "",
    preco: "condicionado", precoTxt: "a norma não proíbe preço, mas a publicidade deve ser moderada, discreta e sem mercantilização (itens 11 e 12)",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Contabilidade: vedadas afirmações desproporcionais, comparações depreciativas e ações que iludam terceiros (item 15).",
  }],
  [/\badministrador(?!a? de condominio)|administracao(?! predial)|consultoria administrativa/, {
    id: "administracao", profissao: "Administração", conselho: "CFA", norma: "Código de Ética do Administrador (RN CFA 671/2025)", quem: "cliente", registro: "CRA",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Administração: o código não tem regra de publicidade; valem o sigilo (art. 5º, III) e a vedação de artifícios enganosos (art. 6º, XVIII).",
  }],
  [/economista|\beconomia|consultoria economica/, {
    id: "economia", profissao: "Economia", conselho: "COFECON", norma: "Código de Ética do Economista (COFECON)", quem: "cliente", registro: "CORECON",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Economia: vedado divulgar informação de forma sensacionalista, promocional ou inverídica e anunciar título que não possa comprovar (item 5, p e q).",
  }],
  [/imobiliaria|corretor(a)? de imoveis|corretagem de imoveis|incorporadora|loteamento/, {
    id: "corretagem", profissao: "Corretagem de Imóveis", conselho: "COFECI", norma: "Código de Ética do Corretor de Imóveis (Res. COFECI 326/1992)", quem: "cliente", registro: "CRECI",
    obrig: "nome, a expressão “Corretor de Imóveis” e “CRECI nº” em toda divulgação, com pelo menos 25% do tamanho do nome; imobiliária usa “CRECI nº …-J” (Res. COFECI 1.065/2007)",
    depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Corretagem: só anuncie imóvel com autorização escrita do proprietário (Lei 6.530/1978, art. 20) e com dados rigorosamente certos, sem anúncio capcioso (Código, arts. 4º e 6º).",
  }],
  [/representante comercial|representacao comercial|representantes comerciais/, {
    id: "representacao", profissao: "Representação Comercial", conselho: "CONFERE", norma: "Código de Ética do Representante Comercial (Res. CONFERE 277/2004)", quem: "cliente", registro: "CORE",
    obrig: "número da carteira profissional do CORE na propaganda (Lei 4.886/1965, art. 22)",
    depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Representação comercial: vedado anunciar de forma imoderada que induza a erro e oferecer serviços em condições aviltantes (Código, art. 8º, §3º).",
  }],
  [/arquitet|urbanis/, {
    id: "arquitetura", profissao: "Arquitetura e Urbanismo", conselho: "CAU", norma: "Código de Ética e Disciplina do CAU (Res. CAU/BR 52/2013)", quem: "cliente", registro: "CAU",
    obrig: "nome, número do registro no CAU e a atividade em toda peça publicitária (Lei 12.378/2010, art. 14)",
    depo: "livre", depoTxt: "",
    antes: "condicionado", antesTxt: "obra ou projeto no imóvel do cliente só com consentimento prévio formal, informando cidade, UF e responsável técnico e dando crédito aos coautores (Guia Ético do CAU nas Mídias Sociais)",
    preco: "condicionado", precoTxt: "honorários só quando o interessado solicitar, e escritório não deve divulgar preço (Regra 5.2.3; Guia Ético do CAU)",
    cta: "livre", aval: true, sigilo: false,
    extra: "Arquitetura: divulgue com veracidade, sem assumir autoria que não tenha (Regras 3.2.8 e 3.2.9).",
  }],
  [/engenh|agronom|geolog|geociencia|agrimensur|topograf/, {
    id: "engenharia", profissao: "Engenharia, Agronomia e Geociências", conselho: "CONFEA", norma: "Código de Ética do Confea (Res. CONFEA 1.002/2002)", quem: "cliente", registro: "CREA",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Engenharia e agronomia: a publicidade deve ter informação certa, precisa e objetiva (art. 9º, III, c), sem honorários vis ou artifícios enganosos (art. 10, III); título e número da carteira são obrigatórios em trabalhos gráficos e orçamentos (Lei 5.194/1966, art. 14).",
  }],
  [/tecnico industrial|tecnicos industriais|tecnico em eletrotecnica|tecnico em mecanica|tecnico em seguranca/, {
    id: "tecnico-industrial", profissao: "Técnico Industrial", conselho: "CFT", norma: "Código de Ética do Técnico Industrial (Res. CFT 206/2022)", quem: "cliente", registro: "CRT",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Técnico industrial: vedado usar artifícios enganosos para conquistar contratos (art. 50, III, c) e aviltar honorários (art. 59, IV).",
  }],
  [/tecnico agricola|tecnicos agricolas|agrotecnic/, {
    id: "tecnico-agricola", profissao: "Técnico Agrícola", conselho: "CFTA", norma: "Código de Ética do Técnico Agrícola (Res. CFTA 62/2025)", quem: "cliente", registro: "CRTA",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Técnico agrícola: a publicidade deve trazer informação certa, precisa e objetiva (art. 8º, l), sem artifícios enganosos (art. 9º, XXI).",
  }],
  [/profissional da quimica|quimico responsavel|quimico industrial|analises quimicas|consultoria quimica|engenharia quimica/, {
    id: "quimica", profissao: "Química", conselho: "CFQ", norma: "Código de Ética da Química (RN CFQ 311/2023)", quem: "cliente", registro: "CRQ",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Química: vedado conteúdo inverídico ou sensacionalista (art. 12, XIV) e publicidade que desonre a profissão, inclusive nas redes (art. 12, XX).",
  }],
  [/biolog/, {
    id: "biologia", profissao: "Biologia", conselho: "CFBio", norma: "Código de Ética do Biólogo (Res. CFBio 2/2002)", quem: "cliente", registro: "CRBio",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Biologia: o código não tem regra de publicidade; vale não usar título ou especialidade que não possa comprovar (art. 28).",
  }],
  [/educacao fisica|personal trainer|preparador fisico|treinamento funcional/, {
    id: "educacao-fisica", profissao: "Educação Física", conselho: "CONFEF", norma: "Código de Ética do CONFEF (Res. CONFEF 508/2023)", quem: "aluno", registro: "CREF",
    obrig: "nome e número do CREF em toda publicidade, digital ou presencial (Res. CONFEF 508/2023, art. 4º)",
    depo: "condicionado", depoTxt: "imagem e dados de aluno só com consentimento (Res. CONFEF 542/2024)",
    antes: "condicionado", antesTxt: "com autorização do aluno e sem conteúdo tecnicamente infundado (Res. CONFEF 508/2023, art. 5º, XVII)",
    preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Educação física: vedado publicar nas redes conteúdo tecnicamente infundado ou inapropriado (art. 5º, XVII) e oferecer serviços com aviltamento de honorários (art. 10, §2º).",
  }],
  [/bibliotec/, {
    id: "biblioteconomia", profissao: "Biblioteconomia", conselho: "CFB", norma: "Código de Ética do Bibliotecário (Res. CFB 207/2018)", quem: "cliente", registro: "CRB",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Biblioteconomia: a publicidade deve ser digna (art. 5º, h) e o sigilo vale quando o assunto exigir (art. 5º, g).",
  }],
  [/museolog|museu/, {
    id: "museologia", profissao: "Museologia", conselho: "COFEM", norma: "Código de Ética do Museólogo (Res. COFEM 63/2021)", quem: "cliente", registro: "COREM",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: false,
    extra: "Museologia: o código não tem regra de publicidade; vale não usar título que não possa comprovar (art. 23) e o sigilo (art. 7º, IV).",
  }],
  [/estatistic/, {
    id: "estatistica", profissao: "Estatística", conselho: "CONFE", norma: "Código de Ética do Estatístico (Res. CONFE 58/1976)", quem: "cliente", registro: "CONRE",
    obrig: "", depo: "livre", depoTxt: "", antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "livre", aval: true, sigilo: true,
    extra: "Estatística: vedado aviltar honorários ou fazer concorrência desleal (art. 12) e quebrar o sigilo dos clientes (art. 4º, c).",
  }],
  [/relacoes publicas/, {
    id: "relacoes-publicas", profissao: "Relações Públicas", conselho: "CONFERP", norma: "Código de Ética dos Profissionais de Relações Públicas (CONFERP)", quem: "cliente", registro: "CONRERP",
    obrig: "", depo: "condicionado", depoTxt: "a divulgação deve se limitar a informar habilidades, qualificações e condições de atendimento (art. 9º); se usar depoimento, só com autorização e sem exagero",
    antes: "livre", antesTxt: "", preco: "livre", precoTxt: "",
    cta: "condicionado", aval: true, sigilo: true,
    extra: "Relações públicas: os serviços só podem ser divulgados com exatidão e dignidade (art. 9º), sem informação falsa ou enganosa (art. 2º, d).",
  }],
];
export function eticaDe(segmento: string): Etica | null {
  const t = (segmento || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/equipamentos|material hospitalar|artigos|loja de|distribuidora|software/.test(t)) return null; // comércio e produto não têm conselho
  for (const [re, e] of ETICAS) if (re.test(t)) return e;
  return null;
}
// o registro no texto: obrigatório pela norma, ou boa prática quando a norma não exige em anúncio
const regFrase = (e: Etica) => (e.obrig ? ` Incluímos o que a norma exige: ${e.obrig}.` : ` Incluímos o número de registro (${e.registro}), como boa prática.`);

// o que a Maranata entrega em cada área quando há código de ética (substitui o texto padrão só onde a regra muda algo)
const ENTREGA_ETICA = (e: Etica): Record<string, string> => {
  const o: Record<string, string> = {
    instagram: `Criamos o Instagram profissional com bio, visual e link para o WhatsApp, seguindo o ${e.norma}.${regFrase(e)}`,
    ig_bio: `Reescrevemos nome e bio com a especialidade e a cidade, para você ser encontrado e passar confiança.${regFrase(e)}`,
    site: `Criamos (ou refazemos) o seu site rápido no celular, com serviços, formação, mapa e botões de WhatsApp e agenda${e.depo === "vedado" ? ", sem depoimentos" : ""}.${regFrase(e)}`,
  };
  if (e.cta !== "livre") {
    o.ig_engajamento = `Criamos conteúdos educativos, caixas de pergunta e enquetes que geram conversa de forma natural, sem "comente QUERO", sorteio ou promoção${e.sigilo ? ", e respondemos os comentários com sigilo" : ""}.`;
    o.ig_legendas = e.cta === "vedado"
      ? "Escrevemos legendas informativas, que terminam apenas com o canal de contato, sem chamada para contratação, urgência ou promoção."
      : "Escrevemos legendas informativas, cada uma com uma chamada discreta para agendar ou falar no WhatsApp, sem apelo promocional ou urgência.";
    o.ig_link = "Configuramos o link da bio direto para o WhatsApp ou a agenda, com mensagem de atendimento clara e sem apelo comercial.";
    o.atendimento = `Configuramos o WhatsApp Business com respostas rápidas e agendamento online e, se fizer sentido, anúncios informativos dentro do ${e.norma}.`;
  }
  if (e.depo === "vedado") {
    o.ig_prova = `Mostramos autoridade de forma ética: formação, especialização, conteúdo educativo e participação em eventos, sem depoimentos nem casos de ${plq(e.quem)}.`;
    o.ig_fixados = `Montamos os posts fixados com apresentação e currículo do profissional, o registro (${e.registro}) e o conteúdo educativo de maior alcance.`;
    o.ig_destaques = "Criamos os destaques Sobre mim, Dúvidas frequentes, Como funciona o atendimento e Onde fica, que respondem o essencial sem expor ninguém.";
    o.ig_formatos = `Roteirizamos, gravamos e editamos Reels educativos (dúvidas, explicações, bastidores do método), sem casos de ${plq(e.quem)} e sem promessa de resultado.`;
    o.tiktok = `Adaptamos Reels educativos para o TikTok e cuidamos da frequência, sem expor ${plq(e.quem)} e sem promessa de resultado.`;
  } else if (e.depo === "condicionado") {
    o.ig_prova = `Publicamos prova do trabalho dentro da norma: ${e.depoTxt}.`;
  }
  if (e.sigilo || e.antes === "vedado") o.google_perfil = `Otimizamos o seu Perfil da Empresa (categoria, horário, links e posts informativos) com fotos de fachada, ambiente e equipe, sem fotos de ${plq(e.quem)}.`;
  if (!e.aval) o.avaliacoes = `Cuidamos da reputação no Google dentro do ${e.norma}: perfil completo e respostas com sigilo, sem confirmar atendimento, sem pedir nem divulgar depoimentos.`;
  else if (e.sigilo) o.avaliacoes = `Montamos o convite para avaliar no Google, sem oferecer nada em troca, e respondemos cada avaliação com sigilo, sem confirmar atendimento nem expor ${e.quem}.`;
  return o;
};
const ENTREGA_ACAO_ETICA = (e: Etica): [RegExp, string][] => [
  [/^Criar o Instagram profissional/, `Criamos o perfil do zero: nome, bio com especialidade, visual e link para o WhatsApp, com os primeiros posts já no ar.${regFrase(e)}`],
  [/^Revisar posts com depoimentos/, `Revisamos o perfil, retiramos ou ajustamos o que o ${e.norma} não permite e deixamos um padrão de conteúdo educativo.`],
  [/^Publicar 1 conteúdo educativo/, "Planejamos, escrevemos e publicamos 1 conteúdo educativo por semana (carrossel, Reels ou artigo), mostrando a sua autoridade sem expor ninguém."],
  [/^Publicar 1 resultado ou depoimento/, `Coletamos e publicamos 1 prova por semana dentro da norma: ${e.depoTxt || "com autorização do cliente"}.`],
  [/^Gerar conversa com conteúdo educativo/, `Criamos caixas de pergunta, enquetes e conteúdos que convidam à dúvida, e respondemos tudo${e.sigilo ? " com sigilo" : ""}, sem sorteio, promoção ou apelo.`],
  [/^Fechar a legenda com o canal de contato/, "Escrevemos todas as legendas informativas, terminando só com o canal de contato, de forma discreta."],
  [/^Colocar uma chamada discreta/, "Escrevemos todas as legendas com uma chamada discreta para agendar ou falar no WhatsApp, sem apelo promocional."],
  [/^Fixar 3 posts: apresentação, atendimento/, "Criamos os 3 fixados: quem é o profissional (formação e registro), como funciona o atendimento e o conteúdo educativo de maior alcance."],
  [/^Criar os destaques Sobre mim/, "Desenhamos e publicamos os destaques Sobre mim, Dúvidas frequentes, Como funciona o atendimento e Onde fica."],
  [/^Cuidar da reputação no Google/, `Montamos a rotina de reputação do Perfil da Empresa: perfil completo, respostas com sigilo (sem confirmar atendimento) e monitoramento, sem pedir nem divulgar depoimentos, conforme o ${e.norma}.`],
  [/^Pedir avaliação no Google|^Voltar a receber avaliações/, `Montamos o convite para avaliar no Google logo depois do atendimento, sem oferecer nada em troca${e.sigilo ? ", e respondemos com sigilo, sem confirmar atendimento" : ""}.`],
  [/^Responder as avaliações negativas/, e.sigilo ? "Respondemos com cordialidade e sigilo, sem confirmar que a pessoa é atendida nem discutir o caso, e convidamos a conversar por canal privado." : "Respondemos cada crítica com o tom certo, transformando a reclamação em prova de cuidado."],
  [/^Responder todas as avaliações/, e.sigilo ? "Respondemos as avaliações com cordialidade e sigilo, sem confirmar atendimento nem expor detalhes." : "Respondemos todas as avaliações, as antigas e as novas, com a voz da sua marca."],
  [/^Subir de 10 a 15 fotos/, e.sigilo || e.antes === "vedado" ? `Selecionamos e publicamos fotos de fachada, ambiente e equipe, sem ${plq(e.quem)}.` : "Selecionamos e publicamos fotos reais de fachada, ambiente, equipe e trabalhos, com autorização de quem aparece."],
  [/^Reescrever nome e bio/, `Reescrevemos nome e bio com especialidade, cidade e um canal de contato.${regFrase(e)}`],
  [/^Criar um site próprio/, `Criamos o seu site, rápido no celular, com serviços, formação, mapa e botões de WhatsApp e agendamento.${regFrase(e)}`],
  [/^Avaliar anúncios dentro da norma/, `Estruturamos anúncios dentro do ${e.norma}${e.precoTxt ? `: ${e.precoTxt}` : ""}.`],
];

export function auditar(d: any, respostas: Record<string, string>, ctx: { negocio: string; segmento: string; cidade: string }) {
  const areas: Area[] = [];
  const acoes: Acao[] = [];
  const area = (a: Omit<Area, "faixa" | "rotulo">) => {
    const f = faixaDe(a.nota);
    areas.push({ ...a, encontrei: sem(a.encontrei), fazer: sem(a.fazer), faixa: f, rotulo: ROTULO[f] });
  };
  const acao = (a: Acao) => acoes.push(a);

  const ig = d.instagram ?? {};
  const tt = d.tiktok ?? {};
  const g = d.google ?? {};
  const c = d.concorrentes ?? {};
  const s = d.site ?? {};
  const concs: any[] = Array.isArray(c.concorrentes) ? c.concorrentes : [];
  const mediaAvalConc = concs.length ? concs.reduce((a, x) => a + (x.avaliacoes || 0), 0) / concs.length : null;
  const concComSite = concs.filter((x) => x.tem_site).length;
  const cidadeCurta = ctx.cidade.split(/[-,/]/)[0].trim();
  const etAll = eticaDe(ctx.segmento); // profissão com conselho de classe
  const et = etAll; // regras da profissão: depo, antes, preco, cta, aval e sigilo decidem cada recomendação
  const quemE = et ? et.quem : "cliente";

  // ======================= INSTAGRAM =======================
  if (ig.pulado) {
    area({ chave: "instagram", grupo: "instagram", nome: "Instagram", nota: 0,
      encontrei: "Você informou que não tem Instagram. No Brasil, é o primeiro lugar onde muita gente confere uma empresa local antes de chamar.",
      fazer: `Criar um perfil profissional com o nome "${ctx.negocio}", a cidade na bio e um link direto para o WhatsApp.` });
    acao({ titulo: "Criar o Instagram profissional da empresa", motivo: "Sem perfil, quem pesquisa você não encontra fotos, preços nem prova do seu trabalho.", prioridade: "Alta", prazo: "7 dias", peso: 70, area: "instagram" });
  } else if (ig.falhou) {
    // fica de fora da nota
  } else if (!ig.encontrado) {
    area({ chave: "instagram", grupo: "instagram", nome: "Instagram", nota: 0,
      encontrei: "Não encontramos o perfil informado. Confira se o @ está certo ou se a conta foi desativada.",
      fazer: "Confirmar o @ correto e refazer o Diagnóstico MK para avaliar o Instagram." });
  } else if (ig.privado) {
    area({ chave: "instagram", grupo: "instagram", nome: "Instagram", nota: 1,
      encontrei: `O perfil @${ig.username} está privado: clientes novos não conseguem ver o seu trabalho antes de seguir.`,
      fazer: "Mudar para conta pública e profissional nas configurações do Instagram." });
    acao({ titulo: "Deixar o Instagram público e profissional", motivo: "Perfil privado esconde o seu trabalho justamente de quem ainda não é cliente.", prioridade: "Alta", prazo: "Hoje", peso: 80, area: "instagram" });
  } else {
    // ---- Frequência
    {
      const p30 = ig.posts_30d ?? 0, p7 = ig.posts_7d ?? 0, ult = ig.ultimo_post_dias;
      let nota = p30 >= 12 ? 10 : p30 >= 8 ? 8 : p30 >= 5 ? 6 : p30 >= 3 ? 5 : p30 >= 1 ? 3 : 1;
      if (ult !== null && ult > 60) nota = 0;
      area({ chave: "ig_frequencia", grupo: "instagram", nome: "Frequência", nota,
        encontrei: `${pl(p30, "post", "posts")} nos últimos 30 dias (${p7} na última semana).` +
          (ult !== null ? ` O último foi em ${ig.ultimo_post_data} (há ${pl(ult, "dia", "dias")}).` : "") +
          (p30 === 0 ? " Para quem chega agora, o perfil parece parado." : ""),
        fazer: nota >= 8 ? "Manter pelo menos 3 posts por semana em dias fixos, planejando o mês de uma vez."
          : "Chegar a 3 posts por semana em dias fixos (cerca de 12 por mês), planejando e gravando o conteúdo do mês de uma vez." });
      if (p30 < 8) acao({ titulo: "Postar 3 vezes por semana em dias fixos", motivo: `Foram ${pl(p30, "post", "posts")} nos últimos 30 dias; perfil pouco ativo passa a impressão de empresa parada.`, prioridade: p30 < 4 ? "Alta" : "Média", prazo: "Esta semana", peso: p30 < 4 ? 66 : 45, area: "ig_frequencia" });
    }
    // ---- Mix de formatos
    {
      const n = ig.posts_analisados || 0, r = ig.reels || 0;
      const pct = n ? (r / n) * 100 : 0;
      let nota = pct >= 40 ? 9 : pct >= 25 ? 7 : pct >= 10 ? 5 : r > 0 ? 4 : 2;
      if (r > 0 && ig.ultimo_reels_dias !== null && ig.ultimo_reels_dias > 30) nota -= 1;
      const razao = ig.media_views_reels && ig.seguidores ? ig.media_views_reels / ig.seguidores : null;
      area({ chave: "ig_formatos", grupo: "instagram", nome: "Mix de formatos", nota: clamp10(nota),
        encontrei: `Nos últimos ${n} posts: ${pl(r, "Reels", "Reels")}, ${pl(ig.carrosseis || 0, "carrossel", "carrosséis")} e ${pl(ig.fotos || 0, "foto", "fotos")}.` +
          (r ? ` O último Reels é de ${ig.ultimo_reels_data} (há ${pl(ig.ultimo_reels_dias ?? 0, "dia", "dias")}).` : " Nenhum Reels entre os posts recentes.") +
          (ig.media_views_reels ? ` Os Reels tiveram em média ${fmt(ig.media_views_reels)} reproduções${razao ? `, ${dec(razao)} vezes o número de seguidores` : ""}.` : ""),
        fazer: pct < 40
          ? "Transformar 2 dos 3 posts da semana em Reels curtos (até 30 segundos), com rosto, legenda na tela e o assunto dito nos 2 primeiros segundos: é o formato que mais alcança gente nova da sua cidade."
          : "Manter os Reels e testar ganchos diferentes nos 2 primeiros segundos, repetindo o tema do Reels que mais alcançou." });
      if (pct < 25) acao({ titulo: "Publicar 2 Reels por semana", motivo: r ? `Só ${r} dos ${n} posts recentes ${vb(r, "é Reels", "são Reels")}; ${ig.media_views_reels ? `eles alcançam em média ${fmt(ig.media_views_reels)} pessoas.` : "é o formato que mais alcança quem ainda não te segue."}` : "Nenhum Reels recente; é o formato que mais alcança quem ainda não te segue.", prioridade: "Alta", prazo: "Esta semana", peso: 62, area: "ig_formatos" });
      if (ig.reels_mais_visto && ig.reels_mais_visto.views > 0 && ig.fixados !== null && ig.fixados !== undefined && ig.fixados < 3) {
        acao({ titulo: `Fixar o Reels mais visto${ig.reels_mais_visto.legenda ? ` ("${ig.reels_mais_visto.legenda.slice(0, 40)}${ig.reels_mais_visto.legenda.length > 40 ? "…" : ""}")` : ""}`, motivo: `Ele teve ${fmt(ig.reels_mais_visto.views)} reproduções e ainda há vaga livre nos fixados.`, prioridade: "Média", prazo: "Hoje", peso: 30, area: "ig_fixados" });
      }
    }
    // ---- Engajamento
    {
      const e = ig.engajamento_pct;
      const nota = e === null ? 5 : e >= 3 ? 9 : e >= 1.5 ? 7 : e >= 0.8 ? 5 : e >= 0.3 ? 4 : 2;
      area({ chave: "ig_engajamento", grupo: "instagram", nome: "Engajamento", nota,
        encontrei: `Média de ${dec(ig.media_interacoes)} interações (curtidas e comentários) nos ${ig.posts_media_considerados} posts mais recentes` +
          (e !== null ? `, o equivalente a ${dec(e)}% dos seguidores.` : ".") +
          ` ${ig.posts_sem_comentario} deles não tiveram nenhum comentário; o máximo num post foi ${pl(ig.max_comentarios, "comentário", "comentários")}.`,
        fazer: et && et.cta !== "livre" ? "Fazer posts educativos que convidam à dúvida (caixa de pergunta, enquete), sem pedir comentário em troca de oferta, sorteio ou promoção, e responder os comentários com sigilo."
          : "Terminar 1 de cada 3 posts com uma pergunta ou com \"comente QUERO\", responder todos os comentários na primeira hora e voltar aos Reels." });
      if (nota < 6) acao({ titulo: et && et.cta !== "livre" ? "Gerar conversa com conteúdo educativo, caixa de pergunta e enquete" : "Puxar conversa nos posts com pergunta ou \"comente QUERO\"", motivo: `A média é de ${dec(ig.media_interacoes)} interações por post e ${ig.posts_sem_comentario} dos últimos ${ig.posts_media_considerados} ficaram sem comentário.`, prioridade: "Média", prazo: "Esta semana", peso: 40, area: "ig_engajamento" });
    }
    // ---- Legendas e chamadas
    {
      const n = ig.posts_analisados || 0, cta = ig.posts_com_cta || 0;
      const pct = n ? (cta / n) * 100 : 0;
      let nota = pct >= 60 ? 8 : pct >= 40 ? 7 : pct >= 20 ? 5 : 3;
      if ((ig.legenda_media ?? 0) < 60) nota -= 1;
      if ((ig.hashtags_media ?? 0) > 15) nota -= 1;
      area({ chave: "ig_legendas", grupo: "instagram", nome: "Legendas e chamadas", nota: clamp10(nota),
        encontrei: `${cta} dos ${n} posts recentes ${vb(cta, "termina", "terminam")} com ${et && et.cta === "vedado" ? "um canal de contato (agendar, WhatsApp, link da bio)" : "uma chamada para ação (agendar, chamar no WhatsApp, link da bio, comentar)"}. Legenda média de ${fmt(ig.legenda_media)} caracteres e ${dec(ig.hashtags_media)} hashtags por post.`,
        fazer: et && et.cta === "vedado" ? "Fechar a legenda só com o canal de contato, de forma informativa, sem chamada para contratação, urgência, promoção ou promessa de resultado."
          : et && et.cta === "condicionado" ? "Fechar a legenda com uma chamada discreta, como \"agende pelo link da bio\", sem apelo promocional, urgência ou promessa de resultado."
          : pct < 60
          ? "Fechar toda legenda com uma única chamada clara, como \"agende pelo link da bio\" ou \"chame no WhatsApp\". Uma chamada só, no final."
          : "Manter a chamada no final e variar o formato: pergunta, \"comente\" ou link da bio." });
      if (pct < 40) acao({ titulo: et && et.cta === "vedado" ? "Fechar a legenda com o canal de contato, de forma discreta" : et && et.cta === "condicionado" ? "Colocar uma chamada discreta para agendar no fim das legendas" : "Colocar uma chamada para ação no fim de toda legenda", motivo: `Só ${cta} dos ${n} posts recentes ${vb(cta, "diz", "dizem")} ao cliente o que fazer depois de ler.`, prioridade: "Média", prazo: "Esta semana", peso: 38, area: "ig_legendas" });
    }
    // ---- Link da bio
    {
      const t = ig.link_tipo;
      const nota = !ig.link_bio ? 2 : t === "agendamento" ? 9 : t === "whatsapp" ? 8 : t === "site" ? 7 : t === "link_bio" ? 6 : 4;
      const titulo = ig.link_titulo ? ` Título do link: "${ig.link_titulo}".` : "";
      area({ chave: "ig_link", grupo: "instagram", nome: "Link da bio", nota,
        encontrei: !ig.link_bio ? "O perfil não tem link na bio: quem gosta do seu trabalho não tem um caminho direto para agendar ou chamar."
          : t === "link_bio" ? `O link da bio é um agregador de links (${ig.link_bio}): o cliente precisa de um clique a mais para chegar ao WhatsApp ou ao agendamento.${titulo}`
          : t === "whatsapp" ? `O link da bio leva direto para o WhatsApp (${ig.link_bio}).${titulo}`
          : t === "agendamento" ? `O link da bio leva direto para o agendamento online (${ig.link_bio}).${titulo}`
          : `O link da bio leva para ${ig.link_bio}.${titulo}`,
        fazer: !ig.link_bio ? "Colocar na bio um link direto para o WhatsApp com mensagem pronta (wa.me/55DDDnúmero?text=...) ou para a página de agendamento."
          : t === "link_bio" ? "Trocar o agregador por um link direto para o WhatsApp ou para o agendamento. Cada clique a mais perde gente."
          : t === "site" ? "Conferir se o link leva direto para agendar ou falar no WhatsApp, e não só para a página inicial. Trocar o título do link por algo como \"Agende seu horário\"."
          : "Manter o link direto e usar um título claro, como \"Agende seu horário\"." });
      if (!ig.link_bio) acao({ titulo: "Colocar um link direto para o WhatsApp na bio do Instagram", motivo: "Hoje não há link: quem quer agendar precisa procurar o seu contato.", prioridade: "Alta", prazo: "Hoje", peso: 76, area: "ig_link" });
      else if (t === "link_bio") acao({ titulo: "Trocar o agregador de links da bio por um link direto para agendar", motivo: "Cada clique a mais entre o interesse e o WhatsApp faz cliente desistir.", prioridade: "Alta", prazo: "Hoje", peso: 58, area: "ig_link" });
    }
    // ---- Nome e bio
    {
      const bio: string = ig.bio || "";
      const nomeCampo: string = ig.nome || "";
      const temCta = /(agend|chame|chama|whats|link|↓|👇|reserv|pe[cç]a|clique|or[cç]amento)/i.test(bio);
      const temCidade = cidadeCurta.length > 2 && new RegExp(cidadeCurta.normalize("NFD").replace(/[̀-ͯ]/g, ""), "i").test((bio + " " + nomeCampo).normalize("NFD").replace(/[̀-ͯ]/g, ""));
      const seg0 = ctx.segmento.split(" ")[0].normalize("NFD").replace(/[̀-ͯ]/g, "");
      const nomeComPalavra = seg0.length > 3 && new RegExp(seg0, "i").test(nomeCampo.normalize("NFD").replace(/[̀-ͯ]/g, ""));
      let nota = 3 + (bio.length >= 60 ? 2 : bio.length >= 20 ? 1 : 0) + (temCta ? 2 : 0) + (temCidade ? 2 : 0) + (nomeComPalavra ? 1 : 0);
      nota = clamp10(nota);
      const faltas = [!temCidade && "a cidade", !temCta && (et && et.cta === "vedado" ? "um canal de contato" : "uma chamada para agendar"), bio.length < 60 && "o que você faz e para quem"].filter(Boolean) as string[];
      area({ chave: "ig_bio", grupo: "instagram", nome: "Nome e bio", nota,
        encontrei: (bio ? `Bio atual: "${bio.replace(/\n+/g, " / ").slice(0, 160)}${bio.length > 160 ? "…" : ""}".` : "A bio está vazia.") +
          (faltas.length ? ` Falta ${juntar(faltas)}.` : " Ela diz o que você faz, onde e como chamar.") +
          (nomeComPalavra ? "" : ` O campo nome ("${nomeCampo || ig.username}") não tem a palavra "${ctx.segmento.toLowerCase()}", que é o que as pessoas digitam na busca do Instagram.`),
        fazer: `Nome: "${ctx.negocio} | ${ctx.segmento} em ${cidadeCurta}". Na bio: o que você faz, para quem, a cidade${et ? `, o número de registro (${et.registro})` : ""} e ${et && et.cta === "vedado" ? "o canal de contato, de forma informativa" : `uma chamada como "Agende pelo link ↓"`}.` });
      if (nota < 7) acao({ titulo: et ? "Reescrever nome e bio com especialidade, cidade, registro e canal de contato" : "Reescrever nome e bio com segmento, cidade e chamada para agendar", motivo: faltas.length ? `Hoje falta ${juntar(faltas)}.` : "O nome não ajuda a ser encontrado na busca do Instagram.", prioridade: "Média", prazo: "7 dias", peso: 34, area: "ig_bio" });
    }
    // ---- Conta e contato
    {
      const nota = ig.conta_comercial ? (ig.categoria ? 8 : 6) : 3;
      area({ chave: "ig_conta", grupo: "instagram", nome: "Conta e contato", nota,
        encontrei: ig.conta_comercial
          ? `Conta profissional${ig.categoria ? `, categoria "${ig.categoria}"` : ", mas sem categoria aparecendo"}. Seguindo ${fmt(ig.seguindo)} e com ${fmt(ig.posts_total)} posts no total.`
          : "A conta aparece como pessoal: sem categoria, sem botões de contato e sem as estatísticas do Instagram.",
        fazer: ig.conta_comercial ? "Conferir no app se os botões de WhatsApp, ligar e e-mail estão ativos embaixo da bio." : "Mudar para conta profissional (Configurações > Tipo de conta) e ativar os botões de WhatsApp e ligar." });
      if (!ig.conta_comercial) acao({ titulo: "Mudar o Instagram para conta profissional", motivo: "Libera os botões de contato, a categoria e as estatísticas de alcance.", prioridade: "Alta", prazo: "Hoje", peso: 55, area: "ig_conta" });
    }
    // ---- Posts fixados
    if (ig.fixados !== null && ig.fixados !== undefined) {
      const f = ig.fixados;
      const nota = f >= 3 ? 9 : f === 2 ? 7 : f === 1 ? 5 : 3;
      area({ chave: "ig_fixados", grupo: "instagram", nome: "Posts fixados", nota,
        encontrei: f ? `${pl(f, "post fixado", "posts fixados")} no topo do perfil${f < 3 ? `; ${3 - f === 1 ? "sobra 1 vaga" : `sobram ${3 - f} vagas`}` : ""}.` : "Nenhum post fixado: quem visita o perfil vê só os últimos posts, não os melhores.",
        fazer: et && et.depo === "vedado" ? `Fixar 3 posts: quem é o profissional (formação e registro (${et.registro})), como funciona o atendimento e o conteúdo educativo com mais alcance.`
          : "Fixar 3 posts: um que explica o que você faz e para quem, um com resultado ou depoimento de cliente e o Reels com mais alcance." });
      if (f < 2) acao({ titulo: et && et.depo === "vedado" ? "Fixar 3 posts: apresentação, atendimento e o conteúdo educativo mais visto" : "Fixar 3 posts que vendem: apresentação, resultado e o Reels mais visto", motivo: "Os fixados são a primeira coisa que um cliente novo vê no perfil.", prioridade: "Média", prazo: "Hoje", peso: 32, area: "ig_fixados" });
    }
    // ---- Destaques
    {
      const h = ig.destaques;
      if (h !== null && h !== undefined) {
        const nota = h >= 5 ? 8 : h >= 3 ? 7 : h >= 1 ? 5 : 3;
        area({ chave: "ig_destaques", grupo: "instagram", nome: "Destaques", nota,
          encontrei: h ? `O perfil tem ${pl(h, "destaque", "destaques")}.` : "O perfil não tem destaques: os stories somem em 24 horas e não ficam como vitrine.",
          fazer: et && et.depo === "vedado" ? "Organizar os destaques em: Sobre mim, Dúvidas frequentes, Como funciona o atendimento e Onde fica, sem resultados nem depoimentos."
            : et && et.preco !== "livre" ? "Organizar os destaques em: Serviços, Resultados, Depoimentos (com autorização), Como agendar e Onde fica." : "Organizar os destaques em: Serviços e preços, Resultados, Depoimentos, Como agendar e Onde fica." });
        if (h < 3) acao({ titulo: et && et.depo === "vedado" ? "Criar os destaques Sobre mim, Dúvidas, Como funciona o atendimento e Onde fica" : "Criar os destaques Serviços, Resultados, Depoimentos e Como agendar", motivo: h ? `Hoje são ${h}; os destaques respondem as dúvidas antes da conversa.` : "Hoje não há nenhum; os destaques respondem as dúvidas antes da conversa.", prioridade: "Média", prazo: "15 dias", peso: 24, area: "ig_destaques" });
      }
    }
    // ---- Prova e resultados
    {
      const pv = ig.posts_com_prova || 0, n = ig.posts_analisados || 0;
      if (et && et.depo === "vedado") {
        // com código de ética, divulgar resultado, depoimento ou caso de cliente é o risco, não a virtude
        const nota = pv === 0 ? 9 : pv === 1 ? 6 : pv <= 3 ? 4 : 2;
        area({ chave: "ig_prova", grupo: "instagram", nome: "Autoridade e conteúdo ético", nota,
          encontrei: pv === 0
            ? `Nenhum dos ${n} posts recentes parece divulgar resultado, depoimento ou ${quemE} atendido. Isso está de acordo com o ${et.norma}. O próximo passo é reforçar a autoridade com conteúdo educativo.`
            : `${pv} dos ${n} posts recentes ${vb(pv, "parece falar", "parecem falar")} de resultado, depoimento ou ${quemE} atendido. O ${et.norma} não permite esse tipo de divulgação; vale revisar ${vb(pv, "o post", "os posts")}.`,
          fazer: `${pv ? `Revisar ${vb(pv, "o post", "os " + pv + " posts")} com depoimento ou resultado e arquivar ou reescrever. ` : ""}Mostrar autoridade com conteúdo educativo: formação e especializações, explicações sobre o atendimento e respostas às dúvidas mais comuns, sem expor ${plq(quemE)}.` });
        if (pv > 0) acao({ titulo: `Revisar posts com depoimentos ou resultados de ${plq(quemE)}`, motivo: `${pv} dos ${n} posts recentes ${vb(pv, "parece divulgar", "parecem divulgar")} resultado, depoimento ou ${quemE}; isso merece revisão frente ao ${et.norma}.`, prioridade: "Alta", prazo: "Hoje", peso: 74, area: "ig_prova" });
        else acao({ titulo: "Publicar 1 conteúdo educativo por semana", motivo: "Conteúdo educativo é a forma ética de mostrar autoridade e ser lembrado na hora da escolha.", prioridade: "Média", prazo: "7 dias", peso: 34, area: "ig_prova" });
      } else {
      const nota = pv >= 4 ? 8 : pv >= 2 ? 6 : pv === 1 ? 5 : 3;
      area({ chave: "ig_prova", grupo: "instagram", nome: "Prova e resultados", nota,
        encontrei: `${pv} dos ${n} posts recentes ${vb(pv, "fala", "falam")} de resultado, depoimento ou cliente atendido.` + (pv === 0 ? " O perfil mostra o serviço, mas não a prova de que ele funciona." : ""),
        fazer: !et || et.depo === "livre" ? "Publicar 1 prova por semana: antes e depois, depoimento em vídeo ou print de avaliação do Google, sempre com autorização do cliente."
          : et.id === "medicina" ? "Publicar conteúdo educativo sobre os tratamentos toda semana. Depoimento só de vez em quando e sóbrio (elogio repostado não pode ser reiterado), e antes e depois só com finalidade educativa."
          : `Publicar 1 prova por semana, sempre com autorização por escrito do ${quemE}, dentro das condições abaixo.` });
      if (pv < 2) acao({ titulo: et && et.id === "medicina" ? "Publicar 1 conteúdo educativo por semana" : "Publicar 1 resultado ou depoimento de cliente por semana", motivo: `Só ${pv} dos ${n} posts recentes ${vb(pv, "mostra", "mostram")} prova; é o que convence quem ainda não te conhece.`, prioridade: pv === 0 ? "Alta" : "Média", prazo: "7 dias", peso: pv === 0 ? 50 : 36, area: "ig_prova" });
      }
    }
  }

  // ======================= GOOGLE =======================
  if (!g.falhou) {
    if (!g.encontrado) {
      area({ chave: "google_perfil", grupo: "google", nome: "Perfil no Google", nota: 0,
        encontrei: `${respostas.tem_google === "nao" ? "Você marcou que a empresa ainda não tem perfil, e" : `Procuramos "${ctx.negocio}" em ${ctx.cidade} e`} não encontramos um Perfil da Empresa no Google. Quem busca o seu serviço no Google e no Maps não vê você.`,
        fazer: "Criar o Perfil da Empresa no Google (business.google.com), verificar, escolher a categoria certa e completar horário, telefone, fotos e link do WhatsApp." });
      acao({ titulo: "Criar e verificar o Perfil da Empresa no Google", motivo: "Sem perfil, a empresa não aparece no Google Maps nem nas buscas \"perto de mim\".", prioridade: "Alta", prazo: "Hoje", peso: 100, area: "google_perfil" });
    } else {
      // ---- Perfil
      {
        const faltas: string[] = [];
        let nota = 3;
        if (g.reivindicado === true) nota += 2; else if (g.reivindicado === null) nota += 1; else faltas.push("reivindicar o perfil");
        if (g.site) nota += 1; else faltas.push("link do site ou do WhatsApp");
        if (g.telefone) nota += 1; else faltas.push("telefone");
        if (g.tem_horario) nota += 1; else if (g.tem_horario === false) faltas.push("horário de funcionamento");
        if (g.fotos !== null && g.fotos !== undefined) { nota += g.fotos >= 10 ? 2 : g.fotos >= 3 ? 1 : 0; if (g.fotos < 10) faltas.push(`fotos (são ${g.fotos})`); } else nota += 1;
        if (g.fechado) nota = 1;
        area({ chave: "google_perfil", grupo: "google", nome: "Perfil no Google", nota: clamp10(nota),
          encontrei: (respostas.tem_google === "nao" ? `Você marcou que não tem perfil, mas o Google já mostra um com o nome da empresa${g.reivindicado === false ? ", ainda sem dono" : ""}. ` : "") +
            `Encontramos "${g.titulo}"${g.categoria ? ` na categoria "${g.categoria}"` : ""}. ` +
            (g.reivindicado === false ? "O Google mostra o aviso \"É o proprietário desta empresa?\": o perfil não foi reivindicado. " : g.reivindicado ? "O perfil está reivindicado pelo dono. " : "") +
            `${g.fotos !== null && g.fotos !== undefined ? `${pl(g.fotos, "foto", "fotos")} no perfil; ` : ""}horário ${g.tem_horario ? "preenchido" : "não informado"}; telefone ${g.telefone ? "cadastrado" : "não cadastrado"}; site ${g.site ? `ligado (${g.site.replace(/^https?:\/\//, "").replace(/\/$/, "")})` : "não ligado"}.` +
            (g.categorias?.length > 1 ? ` Categorias listadas: ${g.categorias.slice(0, 5).join(", ")}.` : "") +
            (g.fechado ? " O Google mostra a empresa como fechada." : ""),
          fazer: faltas.length ? `Completar no Perfil da Empresa: ${juntar(faltas)}. Depois, postar 1 novidade por semana no perfil (pode reaproveitar os posts do Instagram).`
            : "Manter o perfil vivo: 1 post por semana, fotos novas todo mês e responder perguntas e avaliações." });
        if (g.fechado) acao({ titulo: "Corrigir o status de \"fechado\" no Google", motivo: "O Google está mostrando a empresa como fechada para quem pesquisa.", prioridade: "Alta", prazo: "Hoje", peso: 100, area: "google_perfil" });
        if (g.reivindicado === false) acao({ titulo: "Reivindicar o Perfil da Empresa no Google", motivo: "Sem reivindicar, você não controla fotos, horário e respostas, e qualquer pessoa pode sugerir alterações.", prioridade: "Alta", prazo: "Hoje", peso: 85, area: "google_perfil" });
        if (!g.site) acao({ titulo: "Ligar o site ou o WhatsApp ao Perfil do Google", motivo: "Quem te encontra no Maps não tem para onde clicar além de ligar.", prioridade: "Alta", prazo: "Hoje", peso: 60, area: "google_perfil" });
        if ((g.fotos ?? 99) < 10) acao({ titulo: "Subir de 10 a 15 fotos no Perfil do Google", motivo: `Hoje são ${pl(g.fotos ?? 0, "foto", "fotos")} no perfil; ${et && (et.sigilo || et.antes === "vedado") ? "fachada, ambiente e equipe passam confiança a quem encontra você no Maps" : "fachada, ambiente, equipe e trabalhos prontos fazem o cliente escolher você no Maps"}.`, prioridade: "Média", prazo: "7 dias", peso: 40, area: "google_perfil" });
      }
      // ---- Avaliações
      {
        const n = typeof g.nota === "number" ? g.nota : null;
        let nota = n === null ? 0 : n >= 4.7 ? 4 : n >= 4.5 ? 3.5 : n >= 4.2 ? 3 : n >= 4 ? 2 : 1;
        const rel = mediaAvalConc ? g.avaliacoes / Math.max(1, mediaAvalConc) : null;
        nota += rel !== null ? (rel >= 1 ? 3 : rel >= 0.6 ? 2 : rel >= 0.3 ? 1 : 0) : (g.avaliacoes >= 100 ? 3 : g.avaliacoes >= 40 ? 2 : g.avaliacoes >= 15 ? 1 : 0);
        const ult = g.ultima_avaliacao_dias;
        nota += ult === null ? 0 : ult <= 14 ? 1.5 : ult <= 45 ? 1 : 0;
        const tr = g.taxa_resposta_pct;
        nota += tr === null ? 0.5 : tr >= 80 ? 1.5 : tr >= 40 ? 0.8 : 0;
        const vezes = mediaAvalConc && g.avaliacoes > 0 ? mediaAvalConc / g.avaliacoes : null;
        area({ chave: "avaliacoes", grupo: "google", nome: "Avaliações", nota: clamp10(nota),
          encontrei: (n !== null && g.avaliacoes ? `Nota ${dec(n)} com ${pl(g.avaliacoes, "avaliação", "avaliações")}. ` : "Ainda sem avaliações no Google. ") +
            (mediaAvalConc ? (vezes && vezes >= 1.5 ? `Os concorrentes da busca têm em média ${fmt(Math.round(mediaAvalConc))}, ${dec(vezes)} vezes mais. ` : `A média dos concorrentes da busca é ${fmt(Math.round(mediaAvalConc))}. `) : "") +
            (ult !== null ? `A última é de ${g.ultima_avaliacao_data} (há ${pl(ult, "dia", "dias")})` : "") +
            (tr !== null ? ` e ${tr}% das ${g.avaliacoes_analisadas} mais recentes têm resposta sua.` : ".") +
            (g.negativas_sem_resposta ? ` ${pl(g.negativas_sem_resposta, "avaliação de até 3 estrelas está", "avaliações de até 3 estrelas estão")} sem resposta.` : "") +
            (respostas.responde_avaliacoes === "sempre" && tr !== null && tr < 50 ? " Você marcou que sempre responde, mas a maioria está sem resposta." : ""),
          fazer: et && !et.aval ? "Não pedir nem incentivar avaliações, porque o código de ética da profissão restringe depoimentos. Completar o perfil e responder as avaliações que chegarem com cordialidade e sigilo, sem confirmar atendimento nem comentar o caso."
            : et && et.sigilo ? "Convidar o cliente a avaliar no Google depois do atendimento, sem oferecer nada em troca, e responder todas as avaliações com sigilo, sem confirmar atendimento nem comentar o caso, começando pelas negativas."
            : "Pedir avaliação a todo cliente atendido, mandando o link direto no WhatsApp logo depois do atendimento, e responder todas as avaliações, começando pelas negativas." });
        if (g.negativas_sem_resposta > 0) acao({ titulo: "Responder as avaliações negativas sem resposta", motivo: `${pl(g.negativas_sem_resposta, "crítica recente fica", "críticas recentes ficam")} à vista de todo cliente novo; uma boa resposta mostra cuidado.`, prioridade: "Alta", prazo: "Hoje", peso: 72, area: "avaliacoes" });
        if ((rel !== null && rel < 0.6) || g.avaliacoes < 20) acao({ titulo: "Pedir avaliação no Google a todo cliente atendido", motivo: mediaAvalConc ? `São ${fmt(g.avaliacoes)} avaliações contra ${fmt(Math.round(mediaAvalConc))} em média dos concorrentes; volume de avaliações pesa na posição do Maps.` : `São ${fmt(g.avaliacoes)} avaliações; volume pesa na posição do Maps e na confiança.`, prioridade: "Alta", prazo: "Esta semana", peso: 70, area: "avaliacoes" });
        if (ult !== null && ult > 30 && !((rel !== null && rel < 0.6) || g.avaliacoes < 20)) acao({ titulo: "Voltar a receber avaliações toda semana", motivo: `A última avaliação é de ${pl(ult, "dia", "dias")} atrás; avaliações paradas passam a impressão de movimento fraco.`, prioridade: "Média", prazo: "Esta semana", peso: 46, area: "avaliacoes" });
        if (tr !== null && tr < 50 && !g.negativas_sem_resposta) acao({ titulo: "Responder todas as avaliações do Google", motivo: `Só ${tr}% das avaliações recentes têm resposta.`, prioridade: "Média", prazo: "Esta semana", peso: 42, area: "avaliacoes" });
        if (et && !et.aval) {
          // não pedimos nem incentivamos avaliação: troca os pedidos por reputação ética
          for (let i = acoes.length - 1; i >= 0; i--) if (/^(Pedir avaliação|Voltar a receber avaliações)/.test(acoes[i].titulo)) acoes.splice(i, 1);
          if ((rel !== null && rel < 0.6) || g.avaliacoes < 20) acao({ titulo: "Cuidar da reputação no Google dentro do código de ética", motivo: `Avaliações pesam no Maps, mas pelo ${et.norma} não é recomendado pedir ou divulgar depoimentos; o caminho é perfil completo e respostas com sigilo.`, prioridade: "Média", prazo: "Esta semana", peso: 46, area: "avaliacoes" });
        }
        if (n !== null && n < 4 && g.avaliacoes > 0) acao({ titulo: "Recuperar a nota do Google acima de 4 estrelas", motivo: `A nota é ${dec(n)}; a maioria dos consumidores descarta empresas abaixo de 4.`, prioridade: "Alta", prazo: "15 dias", peso: 88, area: "avaliacoes" });
      }
      // ---- Posição na busca
      if (!c.falhou && c.total_listados) {
        const pos = c.posicao_negocio;
        const nota = pos === 1 ? 10 : pos === 2 ? 9 : pos === 3 ? 8 : pos && pos <= 5 ? 6 : pos ? 4 : 2;
        const top = concs.slice(0, 3).map((x) => `${x.titulo} (${x.nota ? dec(x.nota) : "sem nota"}, ${pl(x.avaliacoes, "avaliação", "avaliações")})`);
        area({ chave: "busca", grupo: "google", nome: "Posição no Google Maps", nota,
          encontrei: (pos ? `Na busca "${ctx.segmento.toLowerCase()}" em ${ctx.cidade}, você aparece em ${pos}º.` : `Na busca "${ctx.segmento.toLowerCase()}" em ${ctx.cidade}, você não aparece entre os ${c.total_listados} primeiros.`) +
            (top.length ? ` À sua frente ou ao seu lado estão ${juntar(top)}.` : "") +
            (concs.length ? ` ${concComSite} de ${concs.length} concorrentes têm site ligado ao perfil.` : ""),
          fazer: et && !et.aval ? "Os fatores que você controla para subir no Maps sem pedir avaliações: perfil completo com a categoria certa, fotos do ambiente e posts informativos frequentes no Perfil da Empresa."
            : "Os três fatores que você controla para subir no Maps: perfil completo com a categoria certa, avaliações novas toda semana e posts frequentes no Perfil da Empresa." });
        if (!pos || pos > 3) acao({ titulo: `Entrar no top 3 do Google Maps para "${ctx.segmento.toLowerCase()}" em ${cidadeCurta}`, motivo: pos ? `Hoje você está em ${pos}º; a maior parte dos cliques fica com os 3 primeiros.` : "Hoje você não aparece entre os primeiros; a maior parte dos cliques fica com os 3 primeiros.", prioridade: "Média", prazo: "Mensal", peso: 44, area: "busca" });
      }
    }
  }

  // ======================= SITE =======================
  {
    if (!s.tem_site) {
      const como = s.tipo === "link_bio" ? "um agregador de links" : s.tipo === "whatsapp" ? "só um link de WhatsApp" : s.tipo === "rede_social" ? "só as redes sociais" : null;
      area({ chave: "site", grupo: "site", nome: "Site", nota: s.tipo === "link_bio" ? 2 : 1,
        encontrei: `Não encontramos um site próprio${como ? `: hoje você usa ${como}` : ""}. Quem te encontra no Google não tem uma página oficial com ${et && et.preco !== "livre" ? "serviços, formação, registro profissional" : "serviços, preços, fotos"}, localização e botão de agendar.` +
          (concs.length ? ` ${concComSite} de ${concs.length} concorrentes da busca têm site.` : ""),
        fazer: "Ter uma página própria, rápida no celular, com serviços, preços, fotos, mapa e botão de WhatsApp e de agendamento. É o que confirma a empresa para o Google e para as IAs que recomendam empresas." });
      acao({ titulo: "Criar um site próprio com botão de WhatsApp e agendamento", motivo: concs.length ? `${concComSite} de ${concs.length} concorrentes da busca já têm; sem site, você depende só do Instagram e do Maps.` : "Sem site, você depende só do Instagram e do Maps para ser encontrado.", prioridade: "Alta", prazo: "15 dias", peso: 82, area: "site" });
    } else if (s.online === false) {
      area({ chave: "site", grupo: "site", nome: "Site", nota: 1,
        encontrei: `Tentamos abrir ${s.url} e a página não carregou${s.status_http ? ` (erro ${s.status_http})` : ""}. Todo cliente que clicar vai embora.`,
        fazer: "Verificar hospedagem e domínio hoje e, se o site estiver desatualizado, refazer uma página simples e rápida." });
      acao({ titulo: "Colocar o site de volta no ar", motivo: "A página não abriu no teste; todo clique do Google e do Instagram está sendo perdido.", prioridade: "Alta", prazo: "Hoje", peso: 95, area: "site" });
    } else {
      let nota = 3 + (s.https ? 1 : 0) + (s.mobile ? 1.5 : 0) + (s.whatsapp ? 1.5 : 0) + (s.agendamento ? 1 : 0) + (s.sem_descricao === 0 ? 1 : 0) + (s.schema ? 0.5 : 0) + (s.analytics ? 0.5 : 0);
      const ok: string[] = [], falta: string[] = [];
      (s.https ? ok : falta).push(s.https ? "cadeado de segurança (HTTPS)" : "cadeado de segurança (HTTPS)");
      (s.mobile ? ok : falta).push("versão para celular");
      (s.whatsapp ? ok : falta).push("botão de WhatsApp");
      (s.agendamento ? ok : falta).push("agendamento online");
      (s.analytics ? ok : falta).push("medição de visitas (Google Analytics ou Pixel)");
      area({ chave: "site", grupo: "site", nome: "Site", nota: clamp10(nota),
        encontrei: `Analisamos ${pl(s.paginas, "página", "páginas")} de ${s.host || s.url}${s.origem && s.origem !== "informado" ? ` (link encontrado no ${s.origem})` : ""}. ` +
          (ok.length ? `Tem ${juntar(ok)}. ` : "") + (falta.length ? `Não encontramos ${juntar(falta)}. ` : "") +
          (s.sem_descricao ? `${pl(s.sem_descricao, "página está", "páginas estão")} sem descrição para o Google. ` : "Todas as páginas lidas têm descrição para o Google. ") +
          (et ? (s.depoimentos ? (et.depo === "vedado" ? `Há depoimentos ou avaliações no site, o que o ${et.norma} não permite. ` : et.depo === "condicionado" ? `Há depoimentos no site; confira a autorização exigida pelo ${et.norma}. ` : "Há depoimentos ou avaliações no site. ") : "") + (et.preco === "livre" && !s.precos ? "Não aparecem preços no texto. " : "") : (s.precos ? "" : "Não aparecem preços no texto. ") + (s.depoimentos ? "Há depoimentos ou avaliações no site." : "Não há depoimentos de clientes no texto lido.")),
        fazer: falta.length
          ? `Colocar ${juntar(falta.slice(0, 3))}${s.depoimentos ? "" : !et || et.depo === "livre" ? " e uma seção com 3 depoimentos de clientes" : et.depo === "condicionado" ? " e, só com autorização por escrito, uma seção de depoimentos" : ""}.`
          : !et || et.depo === "livre" ? "Colocar depoimentos e as avaliações do Google na página inicial e testar a velocidade no PageSpeed Insights."
          : "Manter o site atualizado com conteúdo educativo e testar a velocidade no PageSpeed Insights." });
      if (!s.whatsapp) acao({ titulo: "Colocar botão de WhatsApp com mensagem pronta no site", motivo: "É no WhatsApp que o cliente quer falar; sem o botão, parte dos visitantes desiste.", prioridade: "Alta", prazo: "Hoje", peso: 64, area: "site" });
      if (!s.mobile) acao({ titulo: "Adaptar o site para celular", motivo: "A maioria das buscas locais é feita no celular, e o site não tem versão adaptada.", prioridade: "Alta", prazo: "15 dias", peso: 60, area: "site" });
      if (!s.https) acao({ titulo: "Ativar o HTTPS (cadeado) no site", motivo: "Sem ele, o navegador avisa o visitante que o site \"não é seguro\".", prioridade: "Média", prazo: "7 dias", peso: 44, area: "site" });
      if (!s.analytics) acao({ titulo: "Instalar Google Analytics ou Pixel do Meta no site", motivo: "Sem medição, não dá para saber quantos clientes chegam pelo site.", prioridade: "Média", prazo: "7 dias", peso: 26, area: "site" });
      if (!s.agendamento && respostas.agendamento !== "sistema") acao({ titulo: "Colocar agendamento online no site e na bio", motivo: "Quem pesquisa à noite ou no fim de semana quer marcar na hora, sem esperar resposta.", prioridade: "Média", prazo: "15 dias", peso: 30, area: "site" });
    }
  }

  // ======================= CONEXÃO ENTRE OS CANAIS =======================
  {
    const itens: [boolean | null, string][] = [];
    if (ig.encontrado) itens.push([!!ig.link_bio && ig.link_tipo !== "rede_social", "a bio do Instagram leva para o WhatsApp, o agendamento ou o site"]);
    if (g.encontrado) itens.push([!!g.site, "o Perfil do Google leva para o site ou o WhatsApp"]);
    if (s.tem_site && s.online !== false) {
      itens.push([!!s.whatsapp, "o site leva para o WhatsApp"]);
      if (ig.encontrado) itens.push([!!s.instagram, "o site leva para o Instagram"]);
      itens.push([!!s.mapa, "o site mostra como chegar (mapa)"]);
    }
    if (g.encontrado && s.tem_site && g.site) {
      const igual = (s.host || "") && g.site.includes(s.host);
      itens.push([!!igual, "o Google aponta para o mesmo site informado"]);
    }
    if (itens.length >= 2) {
      const okN = itens.filter(([v]) => v).length;
      const nota = clamp10((okN / itens.length) * 10);
      const ok = itens.filter(([v]) => v).map(([, t]) => t), falta = itens.filter(([v]) => !v).map(([, t]) => t);
      area({ chave: "conexao", grupo: "site", nome: "Conexão entre os canais", nota,
        encontrei: `${okN} de ${itens.length} ligações ${vb(okN, "funciona", "funcionam")}.` + (ok.length ? ` Funciona: ${juntar(ok)}.` : "") + (falta.length ? ` Falta: ${juntar(falta)}.` : ""),
        fazer: falta.length ? `Fechar as ligações que faltam para o cliente não se perder no caminho: ${juntar(falta.slice(0, 3))}.` : "Manter os canais ligados e usar o mesmo link de WhatsApp com mensagem pronta em todos." });
      if (nota < 6) acao({ titulo: "Ligar Instagram, Google e site entre si", motivo: `Só ${okN} de ${itens.length} ligações ${vb(okN, "funciona", "funcionam")}; o cliente se perde entre um canal e outro.`, prioridade: "Média", prazo: "7 dias", peso: 36, area: "conexao" });
    }
  }

  // ======================= TIKTOK =======================
  if (!tt.pulado && !tt.falhou) {
    if (!tt.encontrado) {
      area({ chave: "tiktok", grupo: "tiktok", nome: "TikTok", nota: 0, encontrei: "Não encontramos o perfil informado no TikTok.", fazer: "Confirmar o @ correto. Se o perfil existe, voltar a postar os mesmos Reels do Instagram por lá." });
    } else {
      const v = tt.videos_30d ?? 0;
      let nota = v >= 12 ? 8 : v >= 8 ? 7 : v >= 4 ? 5 : v >= 1 ? 4 : 2;
      if (tt.media_views && tt.seguidores && tt.media_views >= tt.seguidores) nota += 1;
      area({ chave: "tiktok", grupo: "tiktok", nome: "TikTok", nota: clamp10(nota),
        encontrei: `@${tt.username}: ${fmt(tt.seguidores)} seguidores, ${pl(v, "vídeo", "vídeos")} nos últimos 30 dias` + (tt.ultimo_video_dias !== null ? `, o último há ${pl(tt.ultimo_video_dias, "dia", "dias")}` : "") + `. Média de ${fmt(tt.media_views)} visualizações por vídeo (máximo de ${fmt(tt.max_views)}).`,
        fazer: v < 8 ? "Reaproveitar os Reels do Instagram no TikTok, pelo menos 3 por semana: o alcance lá vem da frequência." : "Manter a frequência e repetir o formato dos vídeos que passaram da média." });
      if (v < 4) acao({ titulo: "Postar no TikTok os mesmos Reels do Instagram", motivo: `Foram ${pl(v, "vídeo", "vídeos")} no último mês; reaproveitar custa pouco e alcança gente nova da cidade.`, prioridade: "Média", prazo: "Esta semana", peso: 22, area: "tiktok" });
    }
  }

  // ======================= PRESENÇA EM CHATS DE IA =======================
  // ChatGPT, Gemini, Perplexity e Claude respondem "quais as melhores [ramo] em [cidade]?" com busca na web
  const pia = d.ia ?? {};
  const iaResp: any[] = pia.consultado && Array.isArray(pia.respostas) ? pia.respostas.filter((x: any) => x.citou !== null) : [];
  if (iaResp.length) {
    const cit = iaResp.filter((x) => x.citou);
    const pontoIA = (x: any) => !x.citou ? 0 : x.posicao === 1 ? 10 : x.posicao && x.posicao <= 3 ? 8 : x.posicao ? 6 : 5;
    const nota = clamp10(iaResp.reduce((s, x) => s + pontoIA(x), 0) / iaResp.length);
    const ramo = ctx.segmento.toLowerCase();
    const linha = (x: any) => x.citou
      ? `${x.ia}: ${x.posicao ? `citou você em ${x.posicao}º lugar` : "citou você"}.`
      : `${x.ia}: não citou${x.citados.length ? `; recomendou ${juntar(x.citados.slice(0, 3))}` : ""}.`;
    const semResp = (pia.respostas || []).filter((x: any) => x.citou === null).map((x: any) => x.ia);
    area({ chave: "ia", grupo: "ia", nome: "Presença nos chats de IA", nota,
      encontrei: `Perguntamos a ${pl(iaResp.length, "IA", "IAs")} com busca na web, como um cliente perguntaria: "${String(pia.pergunta || `Quais são as melhores opções de ${ramo} em ${ctx.cidade}?`).split(" Liste")[0]}". ` +
        `${ctx.negocio} aparece em ${cit.length} de ${iaResp.length}. ${iaResp.map(linha).join(" ")}` +
        (semResp.length ? ` Não conseguimos consultar: ${juntar(semResp)}.` : ""),
      fazer: "Para as IAs recomendarem a empresa: Perfil do Google completo, com avaliações recentes e respondidas; site com nome, endereço, serviços e dados estruturados (schema LocalBusiness); as mesmas informações em todos os canais; e menções em sites, guias e listas da cidade, que são as fontes que as IAs consultam." });
    if (cit.length < iaResp.length) acao({ titulo: "Aparecer nas respostas das IAs (ChatGPT, Gemini, Perplexity e Claude)",
      motivo: `Hoje ${cit.length} de ${iaResp.length} IAs citam a empresa quando alguém pede ${ramo} em ${cidadeCurta}; cada vez mais gente escolhe por essas respostas.`,
      prioridade: cit.length === 0 ? "Alta" : "Média", prazo: "Mensal", peso: cit.length === 0 ? 52 : 34, area: "ia" });
  }

  // ======================= ATENDIMENTO (respostas do quiz) =======================
  {
    const tr = respostas.tempo_resposta, iv = respostas.investimento, or = respostas.origem_clientes;
    const agendaOnline = !!s.agendamento || d.instagram?.link_tipo === "agendamento" || respostas.agendamento === "sistema";
    let pts = 0;
    pts += tr === "5min" ? 4.5 : tr === "1h" ? 3.3 : tr === "mesmo_dia" ? 1.8 : 0.6;
    pts += iv === "mais_2000" ? 3 : iv === "500_2000" ? 2.6 : iv === "ate_500" ? 2 : iv === "impulsiono" ? 1.2 : 0.5;
    pts += or === "indicacao" || or === "passagem" ? 0.8 : 2;
    pts += agendaOnline ? 0.5 : 0;
    const passos = [
      (tr === "demora" || tr === "mesmo_dia") && "ativar saudação e respostas rápidas no WhatsApp Business para ninguém ficar sem resposta",
      !agendaOnline && "oferecer um link de agendamento online",
      (or === "indicacao" || or === "passagem") && (et && et.cta !== "livre" ? "manter um canal de contato que você controla, como o Google bem posicionado e conteúdo educativo" : "criar uma fonte de clientes que você controla, como Google bem posicionado ou anúncios de mensagem"),
      (iv === "nada" || iv === "impulsiono") && (et && et.cta !== "livre" ? `avaliar anúncios dentro das regras do ${et.norma}` : "separar uma verba pequena e fixa para anúncios de mensagem para quem está perto"),
      "perguntar a todo cliente novo \"como você nos conheceu?\" e anotar por 30 dias",
    ].filter(Boolean) as string[];
    area({ chave: "atendimento", grupo: "atendimento", nome: et && et.cta !== "livre" ? "Atendimento e divulgação" : "Atendimento e captação", nota: clamp10(pts),
      encontrei: `Pelas suas respostas, a maior parte dos clientes vem de ${FRASE.origem[or] || "um canal não informado"}; mensagens novas são respondidas ${FRASE.tempo[tr] || "num tempo não informado"}; e a empresa ${FRASE.investe[iv] || "não informou quanto investe em marketing"}.${agendaOnline ? "" : " Não encontramos agendamento online no site."}`,
      fazer: passos.slice(0, 3).map((p, i) => (i === 0 ? p.charAt(0).toUpperCase() + p.slice(1) : p)).join("; ") + "." });
    if (tr === "demora" || tr === "mesmo_dia") acao({ titulo: "Ativar resposta automática no WhatsApp Business", motivo: et && et.cta !== "livre" ? `Você responde ${FRASE.tempo[tr]}; quem procura atendimento costuma falar com mais de um profissional, e a resposta rápida transmite cuidado.` : `Você responde ${FRASE.tempo[tr]}; quem pesquisa chama 2 ou 3 lugares e fecha com quem responde primeiro.`, prioridade: "Alta", prazo: "Esta semana", peso: tr === "demora" ? 60 : 48, area: "atendimento" });
    if (et && et.cta !== "livre" && (iv === "impulsiono" || (iv === "nada" && (or === "indicacao" || or === "passagem")))) acao({ titulo: "Avaliar anúncios dentro da norma do conselho", motivo: `Anúncio pago é possível, mas dentro das regras do ${et.norma}.`, prioridade: "Média", prazo: "15 dias", peso: 24, area: "atendimento" });
    else if (iv === "impulsiono") acao({ titulo: "Trocar o \"impulsionar\" por anúncios de mensagem para o WhatsApp", motivo: "Impulsionar gasta verba com curtidas; anúncios de mensagem para quem está perto trazem conversa com quem quer comprar.", prioridade: "Média", prazo: "15 dias", peso: 28, area: "atendimento" });
    else if (iv === "nada" && (or === "indicacao" || or === "passagem")) acao({ titulo: "Testar anúncios de mensagem com verba pequena", motivo: `Hoje os clientes chegam por ${FRASE.origem[or]}, um canal que você não controla. Anúncio para quem está perto traz conversa no WhatsApp no mesmo dia.`, prioridade: "Média", prazo: "15 dias", peso: 26, area: "atendimento" });
  }

  // ======================= PASSO A PASSO (USO INTERNO) =======================
  // o "o que fazer" de cada área, antes de virar "Como a Maranata resolve". Não vai para o lead: só a equipe vê,
  // pela página interna (para a reunião ou para executar o plano).
  const passoAPasso: Record<string, string> = {};
  for (const ar of areas) passoAPasso[ar.chave] = ar.fazer;
  if (passoAPasso.ia) passoAPasso.ia = "Cada IA busca em um lugar diferente: o ChatGPT no Bing (Bing Webmaster Tools, IndexNow e Bing Places), o Gemini no Google (Perfil da Empresa e Search Console), o Perplexity no índice próprio e nas fontes que cita (diretórios e listas da cidade) e o Claude no Brave Search (links de sites que o Brave já conhece). A base vale para todas: mesmo nome, endereço e telefone em todo canal, robôs das IAs liberados no robots.txt, página da especialidade com dados estruturados e menções em diretórios e guias da cidade. O passo a passo de cada IA está logo abaixo.";
  if (et) { // as mesmas regras da profissão que o relatório do lead mostra, no passo a passo também
    if (passoAPasso.ig_prova) passoAPasso.ig_prova = sem(`${passoAPasso.ig_prova} ${et.depo === "condicionado" ? `Depoimentos: ${et.depoTxt}.` : ""} ${et.antes === "condicionado" ? `Antes e depois: ${et.antesTxt}.` : ""} ${et.extra}`);
    if (passoAPasso.ig_bio && et.obrig) passoAPasso.ig_bio = `${passoAPasso.ig_bio} Obrigatório: ${et.obrig}.`;
    if (passoAPasso.site) passoAPasso.site = sem(`${passoAPasso.site} ${et.obrig ? `Obrigatório: ${et.obrig}.` : ""} ${et.precoTxt ? `Preço: ${et.precoTxt}.` : ""}`);
  }

  // ======================= O QUE A MARANATA FAZ =======================
  // troca o "passo a passo" por quem executa: a Maranata
  const entregaArea = et ? { ...ENTREGA, ...ENTREGA_ETICA(et) } : ENTREGA;
  const entregaAcao = et ? [...ENTREGA_ACAO_ETICA(et), ...ENTREGA_ACAO] : ENTREGA_ACAO;
  for (const ar of areas) { if (entregaArea[ar.chave]) ar.fazer = entregaArea[ar.chave]; }
  // o aviso específico da profissão (registro, sigilo, veracidade), em todas as profissões com conselho
  if (et) for (const ar of areas) {
    if (ar.chave === "ig_prova") ar.fazer = sem(`${ar.fazer} ${et.antes === "condicionado" ? `Antes e depois: ${et.antesTxt}.` : et.antes === "vedado" && et.antesTxt && !/^não se aplica/.test(et.antesTxt) ? `Antes e depois: ${et.antesTxt}.` : ""} ${et.extra}`);
    if (ar.chave === "site" && et.precoTxt) ar.fazer = `${ar.fazer} Preço: ${et.precoTxt}.`;
  }
  for (const ac of acoes) { ac.entrega = entregaAcao.find(([re]) => re.test(ac.titulo))?.[1] ?? entregaArea[ac.area]; }

  // ======================= NOTA GERAL =======================
  let soma = 0, pesos = 0;
  for (const a of areas) {
    if (a.nota === null) continue;
    const p = PESO[a.chave] ?? 0.5;
    soma += a.nota * p; pesos += p;
  }
  const notaGeral = pesos ? Math.round((soma / pesos) * 10) / 10 : 0;
  const faixaGeral = faixaDe(notaGeral);
  const veredito = { bom: "Presença forte, com ajustes finos", razoavel: "Bom caminho, com ajustes a fazer", atencao: et ? "Atenção: a presença digital ainda tem muito espaço para melhorar" : "Atenção: a empresa está deixando dinheiro na mesa", ruim: "Crítico: quem procura ainda não encontra você", cinza: "" }[faixaGeral];

  const pontuadas = areas.filter((a) => a.nota !== null).sort((a, b) => (b.nota! - a.nota!));
  const forte = pontuadas[0];
  const fracas = [...pontuadas].reverse().slice(0, 2);
  const resumo = sem(
    (g.encontrado && typeof g.nota === "number" && g.nota >= 4.5 && g.avaliacoes >= 5 ? `Quem conhece a empresa aprova: nota ${dec(g.nota)} no Google com ${pl(g.avaliacoes, "avaliação", "avaliações")}. `
      : forte && forte.nota! >= 6 ? `O ponto mais forte é ${minus(forte.nome)} (${forte.nota}). ` : "") +
    (fracas.length ? `O que mais pesa contra hoje: ${juntar(fracas.map((a) => `${minus(a.nome)} (${a.nota})`))}. ` : "") +
    (acoes.length ? `Comece por: ${acoes.sort(ordenar)[0].titulo.charAt(0).toLowerCase() + acoes.sort(ordenar)[0].titulo.slice(1)}.` : ""),
  );

  // ======================= PLANO DE AÇÃO =======================
  const vistos = new Set<string>();
  // as 14 ações de maior impacto (o "Faça agora" usa as 3 primeiras por impacto)...
  const planoImpacto = acoes.sort(ordenar).filter((a) => (vistos.has(a.titulo) ? false : (vistos.add(a.titulo), true))).slice(0, 14);
  // ...e o plano completo é mostrado do prazo mais próximo para o mais distante (empate: prioridade e impacto)
  const plano = [...planoImpacto].sort((a, b) => (ORDEM_PRAZO[a.prazo] - ORDEM_PRAZO[b.prazo]) || ordenar(a, b));

  // ======================= DESTAQUES E PERFIL HOJE =======================
  const destaques: { rotulo: string; valor: string; sub: string }[] = [];
  if (ig.encontrado && !ig.privado) {
    destaques.push({ rotulo: "Seguidores", valor: fmt(ig.seguidores), sub: `@${ig.username}` });
    destaques.push({ rotulo: "Posts em 30 dias", valor: `${ig.posts_30d}`, sub: `de ${ig.posts_analisados} lidos · meta: 12` });
    destaques.push({ rotulo: "Interações por post", valor: dec(ig.media_interacoes), sub: `média dos últimos ${ig.posts_media_considerados}` });
  }
  if (g.encontrado) destaques.push({ rotulo: "Nota no Google", valor: g.nota ? dec(g.nota) : "–", sub: pl(g.avaliacoes, "avaliação", "avaliações") });
  if (destaques.length < 4 && c.total_listados) destaques.push({ rotulo: "Posição no Maps", valor: c.posicao_negocio ? `${c.posicao_negocio}º` : "fora", sub: `busca por ${ctx.segmento.toLowerCase()}` });
  if (destaques.length < 4 && s.tem_site && s.online !== false) destaques.push({ rotulo: "Páginas no site", valor: `${s.paginas}`, sub: s.host || "" });
  if (destaques.length < 4 && tt.encontrado) destaques.push({ rotulo: "Seguidores no TikTok", valor: fmt(tt.seguidores), sub: `@${tt.username}` });

  const perfil: { rotulo: string; valor: string; link?: string; nota?: number }[] = [];
  const httpUrl = (u: any) => (typeof u === "string" && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined);
  if (ig.encontrado) {
    perfil.push({ rotulo: "Instagram", valor: `@${ig.username}`, link: `https://www.instagram.com/${ig.username}/` });
    if (ig.bio) perfil.push({ rotulo: "Bio do Instagram", valor: ig.bio });
    perfil.push({ rotulo: "Link da bio", valor: ig.link_bio || "sem link", link: httpUrl(ig.link_bio) });
    if (ig.link_titulo) perfil.push({ rotulo: "Título do link", valor: ig.link_titulo });
    perfil.push({ rotulo: "Conta", valor: ig.conta_comercial ? `Profissional${ig.categoria ? ` · ${ig.categoria}` : ""}` : "Pessoal" });
    perfil.push({ rotulo: "Seguindo", valor: fmt(ig.seguindo) });
    perfil.push({ rotulo: "Posts", valor: fmt(ig.posts_total) });
  }
  if (g.encontrado) perfil.push({ rotulo: "Google", valor: `${g.titulo}${g.nota ? ` · ${dec(g.nota)} ★ (${pl(g.avaliacoes, "avaliação", "avaliações")})` : ""}`, link: httpUrl(g.url), nota: typeof g.nota === "number" ? g.nota : undefined });
  perfil.push({ rotulo: "Site", valor: s.tem_site ? (s.online === false ? `${s.url} (fora do ar)` : s.host || s.url) : "sem site próprio", link: s.tem_site ? httpUrl(s.url) : undefined });
  if (tt.encontrado) perfil.push({ rotulo: "TikTok", valor: `@${tt.username} · ${fmt(tt.seguidores)} seguidores`, link: `https://www.tiktok.com/@${tt.username}` });

  // ======================= REVELAÇÕES =======================
  // números que o cliente não enxerga sozinho: só aparecem quando cruzamos os dados dele com os dos concorrentes.
  // Tudo calculado de dados reais da coleta; nada estimado ou inventado.
  type Revelacao = { valor: string; rotulo: string; texto: string; peso: number };
  const rev: Revelacao[] = [];
  const pos = c.posicao_negocio as number | null | undefined;
  const lider = concs.find((x) => x.posicao === 1) ?? concs[0];
  if (g.encontrado && lider && lider.avaliacoes > 0 && g.avaliacoes >= 0) {
    const razao = lider.avaliacoes / Math.max(1, g.avaliacoes);
    if (razao >= 1.5) rev.push({ valor: `${dec(razao, razao >= 10 ? 0 : 1)}×`, rotulo: "mais avaliações que você", peso: 90,
      texto: `${lider.titulo}, que aparece em 1º no Maps, tem ${fmt(lider.avaliacoes)} avaliações. Você tem ${fmt(g.avaliacoes)}. O Google usa isso para decidir quem aparece primeiro para quem está procurando.` });
  }
  if (g.encontrado && c.total_listados && !c.falhou) {
    if (pos && pos > 3) rev.push({ valor: `${pos}º`, rotulo: `no Maps para "${ctx.segmento.toLowerCase()}"`, peso: 85,
      texto: `Quem busca ${ctx.segmento.toLowerCase()} em ${cidadeCurta} vê ${pos - 1} empresas antes de você. A maior parte dos cliques fica com as 3 primeiras.` });
    else if (!pos) rev.push({ valor: "Fora", rotulo: "dos primeiros do Maps", peso: 88,
      texto: `Na busca por ${ctx.segmento.toLowerCase()} em ${cidadeCurta}, a sua empresa não aparece entre as ${c.total_listados} primeiras. Quem procura hoje não vê você.` });
  }
  if (g.encontrado && typeof g.nota === "number" && g.nota >= 4.6 && pos && pos > 3) rev.push({ valor: dec(g.nota), rotulo: "nota alta, mas pouco vista", peso: 70,
    texto: `${et ? `Quem já foi atendido reconhece o seu trabalho` : "Os seus clientes gostam de você"}. O problema não é a reputação, é aparecer: com nota ${dec(g.nota)} você está em ${pos}º no Maps. Isso se resolve.` });
  if (!s.tem_site && concs.length >= 2 && concComSite > 0) rev.push({ valor: `${concComSite} de ${concs.length}`, rotulo: "concorrentes já têm site", peso: 80,
    texto: `Eles recebem quem chega do Google com ${et && et.preco !== "livre" ? "informações sobre o atendimento" : "preços"}, fotos e botão de agendar. Você depende só do Instagram e do Maps.` });
  if (ig.encontrado && !ig.privado && typeof ig.ultimo_post_dias === "number" && ig.ultimo_post_dias >= 14) rev.push({ valor: `${ig.ultimo_post_dias} dias`, rotulo: "sem postar no Instagram", peso: 75,
    texto: `Para quem chega agora, o perfil parece parado, e perfil parado passa a impressão de empresa parada.` });
  if (ig.encontrado && !ig.privado && typeof ig.ultimo_reels_dias === "number" && ig.ultimo_reels_dias >= 30 && (ig.reels || 0) > 0) rev.push({ valor: `${ig.ultimo_reels_dias} dias`, rotulo: "sem um Reels novo", peso: 55,
    texto: `Reels é o formato que mais entrega o seu conteúdo para gente que ainda não te segue.${ig.media_views_reels ? ` Os seus alcançaram em média ${fmt(ig.media_views_reels)} pessoas.` : ""}` });
  if (g.encontrado && g.negativas_sem_resposta > 0) rev.push({ valor: `${g.negativas_sem_resposta}`, rotulo: `${g.negativas_sem_resposta === 1 ? "crítica sem resposta" : "críticas sem resposta"}`, peso: 78,
    texto: `Todo cliente novo lê isso antes de decidir. Sem resposta, a crítica fica falando sozinha por você.` });
  if (g.encontrado && typeof g.taxa_resposta_pct === "number" && g.taxa_resposta_pct < 50 && !g.negativas_sem_resposta) rev.push({ valor: `${g.taxa_resposta_pct}%`, rotulo: "das avaliações respondidas", peso: 50,
    texto: `O Google valoriza quem responde, e o cliente também. Hoje a maioria das suas avaliações fica sem resposta.` });
  if (ig.encontrado && !ig.privado && ig.posts_media_considerados >= 5 && ig.posts_sem_comentario / ig.posts_media_considerados >= 0.6) rev.push({ valor: `${ig.posts_sem_comentario} de ${ig.posts_media_considerados}`, rotulo: "posts sem nenhum comentário", peso: 52,
    texto: `O Instagram entrega menos para quem não gera conversa. Sem comentário, o post morre rápido.` });
  if (ig.encontrado && !ig.privado && ig.link_tipo === "link_bio") rev.push({ valor: "+1 clique", rotulo: "entre o interesse e o WhatsApp", peso: 58,
    texto: `A sua bio usa um agregador de links. Cada passo a mais entre quem gostou e quem chama faz parte dessas pessoas desistir.` });
  if (respostas.tempo_resposta === "demora" || respostas.tempo_resposta === "mesmo_dia") rev.push({ valor: respostas.tempo_resposta === "demora" ? "+1 dia" : "Horas", rotulo: "para responder um cliente novo", peso: 72,
    texto: et ? `Quem procura atendimento costuma falar com mais de um profissional, e a resposta rápida transmite cuidado.` : `Quem pesquisa costuma chamar 2 ou 3 lugares e fecha com quem responde primeiro.` });
  if (iaResp.length >= 2) {
    const citIA = iaResp.filter((x) => x.citou);
    const outros = [...new Set(iaResp.flatMap((x) => x.citou ? [] : x.citados))].slice(0, 3);
    if (!citIA.length) rev.push({ valor: `0 de ${iaResp.length}`, rotulo: "IAs recomendam você", peso: 86,
      texto: `Quando alguém pede ${ctx.segmento.toLowerCase()}${pia.especialidade ? ` especialista em ${pia.especialidade}` : ""} em ${cidadeCurta} a ${juntar(iaResp.map((x) => x.ia))}, ${outros.length ? `as respostas citam ${juntar(outros)}` : "as respostas citam outras empresas"}, mas não ${ctx.negocio}.` });
    else if (citIA.length < iaResp.length) rev.push({ valor: `${citIA.length} de ${iaResp.length}`, rotulo: "IAs recomendam você", peso: 60,
      texto: `${juntar(citIA.map((x) => x.ia))} ${citIA.length === 1 ? "cita" : "citam"} a empresa; ${juntar(iaResp.filter((x) => !x.citou).map((x) => x.ia))} ainda não.` });
  }
  const revelacoes = rev.sort((a, b) => b.peso - a.peso).slice(0, 4).map(({ peso: _p, ...r }) => r);

  // ordem de exibição: dentro de cada grupo, da nota mais baixa para a mais alta
  const porGrupo = (gr: Area["grupo"]) => areas.filter((a) => a.grupo === gr).sort((a, b) => (a.nota ?? 99) - (b.nota ?? 99));

  return {
    nota: notaGeral,
    faixa: faixaGeral,
    rotulo: ROTULO[faixaGeral],
    veredito,
    resumo,
    destaques: destaques.slice(0, 4),
    revelacoes,
    perfil,
    areas_instagram: porGrupo("instagram"),
    areas_google: porGrupo("google"),
    areas_site: porGrupo("site"),
    areas_ia: porGrupo("ia"),
    areas_outros: [...porGrupo("tiktok"), ...porGrupo("atendimento")],
    etica: et ? { profissao: et.profissao, conselho: et.conselho, quem: et.quem, norma: et.norma, obrigatorio: et.obrig, depoimentos: et.depo, antes_depois: et.antes, preco: et.preco, chamadas: et.cta } : null,
    // as 3 de maior impacto, mostradas do prazo mais próximo para o mais distante
    faca_agora: planoImpacto.slice(0, 3).sort((x, y) => (ORDEM_PRAZO[x.prazo] - ORDEM_PRAZO[y.prazo]) || ordenar(x, y)),
    plano,
    // SÓ USO INTERNO: o servidor tira isto do relatório do lead (ver index.ts). Passo a passo de cada área e o plano completo.
    plano_interno: {
      areas: (["google", "instagram", "site", "ia", "tiktok", "atendimento"] as Area["grupo"][]).flatMap((gr) => porGrupo(gr)).map((a) => ({
        grupo: a.grupo, chave: a.chave, nome: a.nome, nota: a.nota, rotulo: a.rotulo, encontrei: a.encontrei, como_fazer: sem(passoAPasso[a.chave] || ""),
        // chats de IA: o guia completo, com o passo a passo de cada IA, mesmo quando todas já citam a empresa
        ...(a.chave === "ia" ? { guia: guiaDaAcao("Aparecer nas respostas das IAs", ctx, d, et) } : {}),
      })),
      // todas as ações (não só as 14 do plano do lead), cada uma com o guia completo de execução
      acoes: acoes.sort(ordenar).filter((x, i, l) => l.findIndex((y) => y.titulo === x.titulo) === i)
        .sort((a, b) => (ORDEM_PRAZO[a.prazo] - ORDEM_PRAZO[b.prazo]) || ordenar(a, b))
        .map(({ titulo, motivo, prioridade, prazo, area }) => ({ titulo, motivo, prioridade, prazo, area, como_fazer: sem(passoAPasso[area] || ""), guia: guiaDaAcao(titulo, ctx, d, et) })),
    },
  };
}

function ordenar(a: Acao, b: Acao) {
  if (a.prioridade !== b.prioridade) return a.prioridade === "Alta" ? -1 : 1;
  if (b.peso !== a.peso) return b.peso - a.peso;
  return ORDEM_PRAZO[a.prazo] - ORDEM_PRAZO[b.prazo];
}
