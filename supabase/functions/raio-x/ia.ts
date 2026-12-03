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
};
export type PresencaIA = { consultado: true; em: string; respostas: RespostaIA[] } | { pulado: true };

// O modelo mais barato de cada IA que faz busca na web pelo OpenRouter (preços de dezembro/2026).
// Gemini usa a busca do próprio Google ("native"); ChatGPT e Claude usam a busca nativa de cada um; o Perplexity já busca sozinho.
const IAS: { ia: string; modelo: string; motor: "native" | null }[] = [
  { ia: "ChatGPT", modelo: "openai/gpt-5-mini", motor: "native" },
  { ia: "Gemini", modelo: "google/gemini-3.5-flash-lite", motor: "native" },
  { ia: "Perplexity", modelo: "perplexity/sonar", motor: null },
  { ia: "Claude", modelo: "anthropic/claude-haiku-5.5", motor: "native" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// tira da linha só o nome da empresa: "1. **Barbearia X** – centro, ótima…" -> "Barbearia X"
function nomeDaLinha(l: string): string {
  return l.replace(/^\s*(\d+[.)-]|[-*•])\s*/, "").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .split(/\s+[–—-]\s+|:\s|\s\(|\s\|/)[0].trim().slice(0, 80);
}

function analisar(texto: string, citacoes: string[], alvo: { negocio: string; site?: string | null; instagram?: string | null }) {
  const linhas = texto.split(/\n+/).filter((l) => /^\s*(\d+[.)-]|[-*•])\s+\S/.test(l));
  const citados = linhas.map(nomeDaLinha).filter((n) => n.length > 1).slice(0, 8);
  const host = hostDe(alvo.site || "");
  const handle = (alvo.instagram || "").replace(/^@/, "").toLowerCase();
  // a linha é da empresa se trouxer o site ou o @ dela, ou se o nome listado for o mesmo (não só uma palavra em comum)
  const bateLinha = (linha: string) => {
    const t = norm(linha);
    if (host && t.includes(host.toLowerCase())) return true;
    if (handle && handle.length > 3 && t.includes(handle)) return true;
    const nome = nomeDaLinha(linha);
    return semelhancaNomes(alvo.negocio, nome) >= 0.75 && semelhancaNomes(alvo.negocio, nome, "jaccard") >= 0.5;
  };
  let posicao: number | null = null;
  linhas.forEach((l, i) => { if (posicao === null && bateLinha(l)) posicao = i + 1; });
  // citada fora da lista: nome completo no texto, ou o site entre as fontes que a IA usou
  const nomeNoTexto = norm(alvo.negocio).trim().length > 3 && norm(texto).includes(norm(alvo.negocio).trim());
  const citou = posicao !== null || nomeNoTexto || (!!host && citacoes.some((u) => (hostDe(u) || "") === host));
  return { citou, posicao, citados: citados.slice(0, 5) };
}

async function perguntar(cfg: typeof IAS[number], pergunta: string, alvo: { negocio: string; site?: string | null; instagram?: string | null }, chave: string): Promise<RespostaIA> {
  const corpo: Record<string, unknown> = {
    model: cfg.modelo,
    messages: [{ role: "user", content: pergunta }],
    max_tokens: 700,
    web_search_options: { search_context_size: "low" },   // contexto de busca menor = busca mais barata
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
    if (!r.ok || !j?.choices?.[0]) return { ia: cfg.ia, modelo: cfg.modelo, citou: null, posicao: null, citados: [], erro: String(j?.error?.message || `HTTP ${r.status}`).slice(0, 160) };
    const msg = j.choices[0].message || {};
    const texto = String(msg.content || "");
    const citacoes = (Array.isArray(msg.annotations) ? msg.annotations : []).map((a: any) => a?.url_citation?.url).filter(Boolean);
    return { ia: cfg.ia, modelo: cfg.modelo, ...analisar(texto, citacoes, alvo) };
  } catch (e) {
    return { ia: cfg.ia, modelo: cfg.modelo, citou: null, posicao: null, citados: [], erro: String((e as Error).message).slice(0, 160) };
  }
}

export async function verificarPresencaIA(p: { negocio: string; segmento: string; cidade: string; site?: string | null; instagram?: string | null }, chave: string): Promise<PresencaIA> {
  if (!chave) return { pulado: true };
  // a pergunta que um cliente faria, sem citar a empresa (senão a IA a "encontra" à força)
  const pergunta = `Estou em ${p.cidade}. Quais são as melhores opções de ${p.segmento.toLowerCase()} na minha cidade? ` +
    `Liste até 5 empresas pelo nome, uma por linha, numeradas, com uma frase curta sobre cada uma.`;
  const respostas = await Promise.all(IAS.map((cfg) => perguntar(cfg, pergunta, { negocio: p.negocio, site: p.site, instagram: p.instagram }, chave)));
  return { consultado: true, em: new Date().toISOString(), respostas };
}
