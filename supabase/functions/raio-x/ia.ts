// Presença em chats de IA: pergunta a ChatGPT, Gemini, Perplexity e Claude (via OpenRouter, com busca na web)
// quais são as melhores empresas do ramo na cidade, e confere se a empresa aparece e em que posição.
// É uma aproximação do que o cliente veria no app de cada IA (o app pode usar outra versão do modelo,
// a localização e o histórico da pessoa), feita com o modelo mais barato de cada uma que faz busca.
import { semelhancaNomes, hostDe } from "./apify.ts";

export type RespostaIA = {
  ia: string;                 // ChatGPT, Gemini, Perplexity, Claude
  modelo: string;             // modelo usado no OpenRouter
  citou: boolean | null;      // null = não conseguimos consultar
  posicao: number | null;     // posição na lista (1 = primeira)
  citados: string[];          // as empresas que a IA recomendou (até 5)
  erro?: string;
  trecho?: string;            // começo da resposta, para conferência interna (fica só no banco)
  custo_usd?: number | null;  // custo real informado pelo OpenRouter
};
export type PresencaIA = { consultado: true; em: string; pergunta: string; especialidade: string | null; respostas: RespostaIA[] } | { pulado: true };

// O modelo mais barato de cada IA que faz busca na web pelo OpenRouter (preços de dezembro/2026).
// Gemini usa a busca do próprio Google ("native"); ChatGPT e Claude usam a busca nativa de cada um; o Perplexity já busca sozinho.
// Custo real medido no teste de 03/12/2026 (gpt-5-mini US$ 0,046; gemini-3.5-flash-lite US$ 0,029) levou aos modelos menores abaixo.
const IAS: { ia: string; modelo: string; motor: "native" | "exa" | null; esforco: "minimal" | "low" | null }[] = [
  // a OpenAI recusa busca na web com raciocínio "minimal": o mínimo aceito é "low"
  // gpt-4o-mini foi testado e não serve: não tem a busca na web da OpenAI (o provedor recusa web_search_options)
  { ia: "ChatGPT", modelo: "openai/gpt-5-nano", motor: "native", esforco: "low" },
  // o 2.5-flash-lite não tem a busca nativa do Google; o 3.1-flash-lite é o mais barato da linha 3
  { ia: "Gemini", modelo: "google/gemini-3.1-flash-lite", motor: "native", esforco: "low" },
  { ia: "Perplexity", modelo: "perplexity/sonar", motor: null, esforco: "low" },
  { ia: "Claude", modelo: "anthropic/claude-haiku-5.5", motor: "native", esforco: "low" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// limpa o markdown do começo da linha: "### 1. **Nome**", "**1. Nome**", "- **Nome**"
const semMarcas = (l: string) => l.replace(/^\s*#{1,6}\s*/, "").replace(/^\s*\*\*(?=\d)/, "").trim();
const ehItem = (l: string) => /^(\d+\s*[.)º°-]|[-*•])\s*\S/.test(semMarcas(l));

// tira da linha só o nome da empresa: "1. **Barbearia X** – centro, ótima…" -> "Barbearia X"
function nomeDaLinha(l: string): string {
  return semMarcas(l).replace(/^(\d+\s*[.)º°-]|[-*•])\s*/, "").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .split(/\s+[–—-]\s+|:\s|\s\(|\s\|/)[0].replace(/[:.]$/, "").trim().slice(0, 80);
}

// palavras que não identificam uma empresa (aparecem no nome de várias): ficam de fora da comparação
const GENERICAS = new Set(("de da do das dos e em a o para com sua seu the and ltda me eireli epp sa clinica clinicas centro instituto espaco studio estudio " +
  "consultorio grupo casa loja agencia escritorio servicos especialista especializada especializado atendimento psicologa psicologo " +
  "psicologia medico medica dra dr doutora doutor odontologia dentista advocacia advogado advogada contabilidade barbearia salao estetica " +
  "academia restaurante pet shop marketing digital oficina auto imoveis imobiliaria cidade").split(/\s+/));
const palavras = (s: string, extra: Set<string>) => [...new Set(norm(s).replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
  .filter((w) => w.length > 1 && !GENERICAS.has(w) && !extra.has(w)))];

// o nome listado pela IA é desta empresa? compara só as palavras que identificam (ex.: "karol", "moreno"),
// ignorando o ramo e termos comuns, para nomes longos ("Karol Moreno Psicóloga Especialista em…") baterem com "Karol Moreno"
function mesmoNome(negocio: string, listado: string, segmento = ""): boolean {
  const doRamo = new Set(norm(segmento).split(/\W+/));
  const A = palavras(negocio, doRamo), B = palavras(listado, doRamo);
  if (!A.length || !B.length) return semelhancaNomes(negocio, listado) >= 0.9 && semelhancaNomes(negocio, listado, "jaccard") >= 0.6;
  const comuns = B.filter((w) => A.includes(w)).length;
  // todas as palavras próprias do nome listado estão no nome da empresa (e são pelo menos 2, ou o nome todo tem 1 só)
  return comuns === B.length && (comuns >= 2 || A.length === 1);
}

function analisar(texto: string, citacoes: string[], alvo: { negocio: string; segmento?: string; site?: string | null; instagram?: string | null }) {
  const linhas = texto.split(/\n+/).filter(ehItem);
  const citados = linhas.map(nomeDaLinha).filter((n) => /[A-Za-zÀ-ú]{2}/.test(n) && !/^(verifi|observa|dica|nota|importante|aten[cç])/i.test(n)).slice(0, 8);
  const host = hostDe(alvo.site || "");
  const handle = (alvo.instagram || "").replace(/^@/, "").toLowerCase();
  // a linha é da empresa se trouxer o site ou o @ dela, ou se o nome listado for o mesmo (não só uma palavra em comum)
  const bateLinha = (linha: string) => {
    const t = norm(linha);
    if (host && t.includes(host.toLowerCase())) return true;
    if (handle && handle.length > 3 && t.includes(handle)) return true;
    return mesmoNome(alvo.negocio, nomeDaLinha(linha), alvo.segmento);
  };
  let posicao: number | null = null;
  linhas.forEach((l, i) => { if (posicao === null && bateLinha(l)) posicao = i + 1; });
  // fora da lista, só conta se o site da empresa estiver entre as fontes que a IA usou (nome "contido" em outro nome não conta)
  const citou = posicao !== null || (!!host && citacoes.some((u) => (hostDe(u) || "") === host));
  return { citou, posicao, citados: citados.slice(0, 5) };
}

async function perguntar(cfg: typeof IAS[number], pergunta: string, alvo: { negocio: string; segmento?: string; site?: string | null; instagram?: string | null }, chave: string): Promise<RespostaIA> {
  const corpo: Record<string, unknown> = {
    model: cfg.modelo,
    messages: [{ role: "user", content: pergunta }],
    max_tokens: 1500,                                      // modelos que raciocinam gastam parte disso antes de responder
    ...(cfg.esforco ? { reasoning: { effort: cfg.esforco } } : {}),  // raciocínio curto (só nos modelos que raciocinam)
    web_search_options: { search_context_size: "low" },   // contexto de busca menor = busca mais barata
    usage: { include: true },                              // o OpenRouter devolve o custo real da chamada
  };
  if (cfg.motor) corpo.plugins = [{ id: "web", engine: cfg.motor, max_results: 5 }];
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json", "X-Title": "Diagnostico MK" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(40_000),
    });
    const j = await r.json().catch(() => null);
    // o modelo não tem busca nativa: repete uma vez com a busca do OpenRouter (Exa). A chamada recusada não é cobrada.
    if (cfg.motor === "native" && /does not support native web search/i.test(String(j?.error?.message || ""))) {
      return perguntar({ ...cfg, motor: "exa" }, pergunta, alvo, chave);
    }
    const custo_usd = typeof j?.usage?.cost === "number" ? j.usage.cost : null;
    const falha = (erro: string) => ({ ia: cfg.ia, modelo: cfg.modelo, citou: null, posicao: null, citados: [], erro: erro.slice(0, 200), custo_usd, trecho: JSON.stringify(j ?? {}).slice(0, 400) });
    if (!r.ok || !j?.choices?.[0]) return falha(String(j?.error?.message || j?.error || `HTTP ${r.status} sem resposta`));
    const msg = j.choices[0].message || {};
    const texto = String(msg.content || "");
    if (!texto.trim()) return falha(`resposta vazia (${j.choices[0].finish_reason || "?"})`);
    const citacoes = (Array.isArray(msg.annotations) ? msg.annotations : []).map((a: any) => a?.url_citation?.url).filter(Boolean);
    return { ia: cfg.ia, modelo: cfg.modelo, ...analisar(texto, citacoes, alvo), trecho: texto.slice(0, 600), custo_usd };
  } catch (e) {
    return { ia: cfg.ia, modelo: cfg.modelo, citou: null, posicao: null, citados: [], erro: String((e as Error).message).slice(0, 160) };
  }
}

export async function verificarPresencaIA(p: { negocio: string; segmento: string; cidade: string; site?: string | null; instagram?: string | null }, chave: string): Promise<PresencaIA> {
  if (!chave) return { pulado: true };
  // a pergunta que um cliente faria, sem citar a empresa (senão a IA a "encontra" à força)
  // a pergunta que o cliente dessa empresa faria: com a especialidade, quando o nome diz qual é
  const esp = especialidadeDe(p.negocio);
  const pergunta = esp
    ? `Estou em ${p.cidade} e procuro um profissional ou empresa de ${p.segmento.toLowerCase()} especialista em ${esp}. Quem você recomenda? ` +
      `Liste até 5 opções pelo nome, uma por linha, numeradas, com uma frase curta sobre cada uma.`
    : `Estou em ${p.cidade}. Quais são as melhores opções de ${p.segmento.toLowerCase()} na minha cidade? ` +
      `Liste até 5 empresas pelo nome, uma por linha, numeradas, com uma frase curta sobre cada uma.`;
  const respostas = await Promise.all(IAS.map((cfg) => perguntar(cfg, pergunta, { negocio: p.negocio, segmento: p.segmento, site: p.site, instagram: p.instagram }, chave)));
  return { consultado: true, em: new Date().toISOString(), pergunta, especialidade: esp, respostas };
}

// "Karol Moreno Psicóloga Especialista em Borderline e DBT" -> "borderline e DBT"
export function especialidadeDe(negocio: string): string | null {
  const m = negocio.match(/\b(?:especialista|especializad[ao]s?|especialidade|foco|focad[ao]s?|refer[eê]ncia)\s+(?:em|no|na|nos|nas|de)\s+(.{3,70})$/i);
  if (!m) return null;
  const e = m[1].replace(/[|•·–—-].*$/, "").replace(/[.,;:!]+$/, "").trim();
  // mantém siglas (DBT, TCC, TEA) e deixa o resto em minúsculas
  return e ? e.split(/\s+/).map((w) => (/^[A-ZÀ-Ú0-9]{2,6}$/.test(w) ? w : w.toLowerCase())).join(" ") : null;
}
