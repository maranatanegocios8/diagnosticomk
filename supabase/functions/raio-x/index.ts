// Diagnóstico MK — Maranata Marketing
// Supabase Edge Function (Deno). Toda a coleta é feita pela Apify; o relatório
// é montado por regras (auditoria.ts), sem nenhuma IA.
//
//   POST /raio-x          -> recebe o quiz, salva o lead e dispara os robôs da Apify. Devolve { id }.
//   GET  /raio-x?id=...   -> a página consulta a cada poucos segundos; cada consulta avança o processo:
//                            scraping (robôs rodando) -> collecting (montando o relatório) -> done
//   POST /raio-x?avancar= -> chamado pela própria Apify quando cada robô termina. Assim o relatório
//                            fica pronto (e o lead recebe o link) mesmo que a página tenha sido fechada.
//   GET  /raio-x?stats=1  -> quantas empresas já fizeram o Diagnóstico MK (prova social da capa).

import { createClient } from "npm:@supabase/supabase-js@2";
import {
  abortarRun, apagarColeta, ACTORS, iniciarRun, inputInstagram, inputMapsConcorrentes, inputMapsNegocio, melhorLugar, resolverPlaceId, inputSite, inputTiktok,
  itensDataset, limparHandle, normalizarConcorrentes, normalizarInstagram, normalizarMapsNegocio, normalizarSite,
  normalizarTiktok, normalizarUrl, type RunRef, statusRun, TERMINAL, tipoDeLink,
} from "./apify.ts";
import { auditar, ROTULOS_RESPOSTAS } from "./auditoria.ts";
import { LOGO_EMAIL_PNG_BASE64 } from "./logo_email.ts";
import { qualificar } from "./qualificacao.ts";
import { verificarPresencaIA } from "./ia.ts";
import { criarAreaInterna } from "./area_interna.ts";

// tarefas que continuam depois da resposta (Supabase Edge Runtime)
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
// presença em chats de IA (ChatGPT, Gemini, Perplexity, Claude) pelo OpenRouter; sem a chave, a verificação não roda
const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY") ?? "";

const env = (k: string, d = "") => Deno.env.get(k) ?? d;

const APIFY_TOKEN = env("APIFY_TOKEN");
const WHATSAPP_MARANATA = env("MARANATA_WHATSAPP", "5514988145337");
const SITE_MARANATA = env("MARANATA_SITE", "https://maranatamarketing.com");
const ALLOWED_ORIGIN = env("ALLOWED_ORIGIN", "*");
const LEAD_WEBHOOK_URL = env("LEAD_WEBHOOK_URL");
const APIFY_MAX_USD = Number(env("APIFY_MAX_USD_POR_ROBO", "0.15"));
const LIMITE_POR_EMPRESA = Number(env("LIMITE_POR_EMPRESA_DIA", "2"));
const LIMITE_POR_WHATSAPP = Number(env("LIMITE_POR_WHATSAPP_DIA", "4"));
const LIMITE_POR_IP = Number(env("LIMITE_POR_IP_DIA", "8"));
const TEMPO_MAX_ROBOS_MS = 5 * 60_000;
// limites contra sobrecarga (todos ajustáveis por secret, sem novo deploy)
const LIMITE_POR_EMAIL = Number(env("LIMITE_POR_EMAIL_DIA", "4"));
const LIMITE_POR_IP_10MIN = Number(env("LIMITE_POR_IP_10MIN", "3"));         // rajada de diagnósticos da mesma conexão
const LIMITE_GLOBAL_HORA = Number(env("LIMITE_GLOBAL_HORA", "60"));           // teto do sistema inteiro: protege os créditos da Apify
const LIMITE_GLOBAL_DIA = Number(env("LIMITE_GLOBAL_DIA", "300"));
const LIMITE_LEITURAS_MIN = Number(env("LIMITE_LEITURAS_POR_IP_MIN", "90"));  // a página consulta a cada 3,5 s (~17/min)
const LIMITE_INICIOS_MIN = Number(env("LIMITE_INICIOS_POR_IP_MIN", "5"));
const PAGINA_URL = env("PAGINA_URL");                  // ex.: https://maranatamarketing.com/raio-x
const RESEND_API_KEY = env("RESEND_API_KEY");          // opcional: envia o link do relatório por e-mail
const EMAIL_REMETENTE = env("EMAIL_REMETENTE", "Maranata Marketing <raio-x@maranatamarketing.com>");
// todo e-mail vai para o lead e também para este endereço (a equipe recebe o mesmo link); as respostas do lead caem nele também
const EMAIL_COPIA = env("EMAIL_COPIA", "");
const FUNCAO_URL = env("FUNCAO_URL") || `${env("SUPABASE_URL")}/functions/v1/raio-x`;

const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const TABELA = "raio_x_auditorias";
const OPTS = (webhookUrl?: string) => ({ timeoutSecs: 200, maxChargeUsd: APIFY_MAX_USD, webhookUrl });

// chave que só a função sabe gerar: impede que alguém de fora "avance" um Diagnóstico MK alheio
async function chave(id: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${id}:${env("SUPABASE_SERVICE_ROLE_KEY")}`));
  return [...new Uint8Array(h)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const ganchoDe = async (id: string) => `${FUNCAO_URL}?avancar=${id}&k=${await chave(id)}`;
const linkDe = (row: any) => {
  const base = PAGINA_URL || row.pagina_url;
  return base ? `${base}${base.includes("?") ? "&" : "?"}r=${row.id}` : null;
};

// ---------------- HTTP ----------------

function cors(req: Request) {
  const origin = req.headers.get("origin") || "*";
  const lista = ALLOWED_ORIGIN.split(",").map((s) => s.trim());
  const permitido = ALLOWED_ORIGIN === "*" ? "*" : lista.includes(origin) ? origin : lista[0];
  return {
    "Access-Control-Allow-Origin": permitido,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-chave-interna",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(req) } });

// ---------------- LIMITES DE USO ----------------
// Janela deslizante em memória: barra rajadas antes de tocar no banco ou na Apify. Vale por instância da função
// (o Supabase pode ter mais de uma), por isso os limites que custam dinheiro também são conferidos no banco, em iniciar().
const janelas = new Map<string, number[]>();
function estourou(chave: string, max: number, janelaMs: number) {
  const agora = Date.now();
  const v = (janelas.get(chave) || []).filter((t) => agora - t < janelaMs);
  const passou = v.length >= max;
  if (!passou) v.push(agora);
  janelas.set(chave, v);
  if (janelas.size > 5000) for (const [k, l] of janelas) if (!l.length || agora - l[l.length - 1] > 10 * 60_000) janelas.delete(k);
  return passou;
}
const ipDe = (req: Request) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
function muitas(req: Request, erro: string, segundos = 60) {
  const r = json(req, { erro, limite: true }, 429);
  r.headers.set("Retry-After", String(segundos));
  return r;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  try {
    const u = new URL(req.url);
    const ehApify = req.method === "POST" && u.searchParams.has("avancar"); // chamada da Apify: protegida pela chave "k"
    // Com ALLOWED_ORIGIN definido, só a nossa página pode chamar. O navegador sempre envia o Origin nas chamadas da página;
    // pedido sem Origin ou de outro site é recusado antes de tocar em qualquer dado.
    if (ALLOWED_ORIGIN !== "*" && !ehApify) {
      const permitidas = ALLOWED_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
      const origem = req.headers.get("origin") || "";
      if (!permitidas.includes(origem)) return json(req, { erro: "Origem não autorizada." }, 403);
    }
    if (ehApify) return await avancar(req, u);
    const ipReq = ipDe(req) || "sem-ip";
    // área interna da equipe (login, lista de diagnósticos, equipe): cada rota tem os próprios limites
    const area = await areaInterna.rotear(req, u);
    if (area) return area;
    if (req.method === "GET" && u.searchParams.has("interno")) {
      // chave errada também conta como tentativa: 10 por minuto por conexão, para ninguém ficar chutando a chave
      if (estourou(`int:${ipReq}`, 10, 60_000)) return muitas(req, "Muitas tentativas. Aguarde um minuto.");
      return await consultarInterno(req, u);
    }
    if (req.method === "GET" && estourou(`le:${ipReq}`, LIMITE_LEITURAS_MIN, 60_000)) return muitas(req, "Muitas consultas seguidas. Aguarde um minuto.");
    if (req.method === "POST" && estourou(`ini:${ipReq}`, LIMITE_INICIOS_MIN, 60_000)) return muitas(req, "Muitas tentativas seguidas. Aguarde um minuto e tente de novo.");
    if (req.method === "POST") return await iniciar(req);
    if (req.method === "GET" && u.searchParams.has("stats")) return await estatisticas(req);
    if (req.method === "GET") return await consultar(req);
    return json(req, { erro: "Método não suportado" }, 405);
  } catch (e) {
    console.error(e);
    return json(req, { erro: "Erro interno. Tente novamente em instantes." }, 500);
  }
});

// ---------------- POST: inicia ----------------

const txt = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function normalizarWhats(v: string): string | null {
  let d = v.replace(/\D/g, "");
  // a página manda "+código do país + número": confiamos no código escolhido
  if (v.trim().startsWith("+")) return d.length >= 8 && d.length <= 15 ? d : null;
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (d.length === 9 && /^9/.test(d)) d = "351" + d;
  if (d.length < 11 || d.length > 15) return null;
  return d;
}

async function dispararSite(url: string, origem: string, gancho?: string): Promise<RunRef> {
  const tipo = tipoDeLink(url);
  if (tipo !== "site") return { actor: "", pulado: true, url, origem, tipo };
  try {
    const r = await iniciarRun(ACTORS.site, inputSite(url), APIFY_TOKEN, { ...OPTS(gancho), timeoutSecs: 150 });
    return { ...r, url, origem, tipo };
  } catch (e) {
    return { actor: ACTORS.site, erro: String((e as Error).message).slice(0, 200), url, origem, tipo };
  }
}

async function iniciar(req: Request) {
  if (!APIFY_TOKEN) return json(req, { erro: "Servidor sem APIFY_TOKEN configurado." }, 500);
  let b: any;
  try { b = await req.json(); } catch { return json(req, { erro: "Dados inválidos." }, 400); }
  if (txt(b.empresa_url)) return json(req, { id: crypto.randomUUID() }); // armadilha anti-spam

  const nome = txt(b.nome, 80);
  const email = txt(b.email, 120).toLowerCase();
  const whatsapp = normalizarWhats(txt(b.whatsapp, 30));
  const negocio = txt(b.negocio, 100);
  const segmento = txt(b.segmento, 60);
  const cidade = txt(b.cidade, 80);
  const bairro = txt(b.bairro, 80) || null;
  const instagram = limparHandle(txt(b.instagram, 120));
  const tiktok = limparHandle(txt(b.tiktok, 120));
  const site = normalizarUrl(txt(b.site, 200));
  const mapsUrl = txt(b.maps_url, 500) || null;

  const erros: string[] = [];
  if (nome.length < 2) erros.push("nome");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) erros.push("email");
  if (!whatsapp) erros.push("whatsapp");
  if (negocio.length < 2) erros.push("negocio");
  if (segmento.length < 2) erros.push("segmento");
  if (cidade.length < 2) erros.push("cidade");
  if (b.consentimento !== true) erros.push("consentimento");
  if (erros.length) return json(req, { erro: "Confira os campos destacados.", campos: erros }, 400);

  const respostas: Record<string, string> = {};
  const r = b.respostas && typeof b.respostas === "object" ? b.respostas : {};
  for (const k of Object.keys(ROTULOS_RESPOSTAS)) {
    const v = txt(r[k], 30);
    if (v && ROTULOS_RESPOSTAS[k][v]) respostas[k] = v;
  }
  const desafio = txt(r.desafio, 300);
  if (desafio) respostas.desafio = desafio;
  const pagina = txt(b.pagina, 300);
  const paginaUrl = /^https:\/\/[^\s]+$/.test(pagina) ? pagina.split("#")[0].replace(/[?&]demo=[^&]*/, "") : null;

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  const desde = new Date(Date.now() - 86_400_000).toISOString();
  const { data: anteriores } = await db.from(TABELA).select("id, negocio, status").eq("whatsapp", whatsapp).gte("created_at", desde).order("created_at", { ascending: false });
  // da mesma empresa, o mesmo WhatsApp pode refazer o diagnóstico até LIMITE_POR_EMPRESA vezes por dia (ex.: depois de corrigir o link do Google);
  // passou disso, recusamos. NUNCA devolvemos o id de um relatório existente: o WhatsApp e o nome da empresa não provam
  // quem está pedindo, e quem soubesse os dois leria o relatório (e os dados de contato) de outra pessoa.
  const mesmaEmpresa = (anteriores || []).filter((a: any) => a.negocio.toLowerCase() === negocio.toLowerCase() && a.status !== "error");
  if (mesmaEmpresa.length >= LIMITE_POR_EMPRESA) {
    return json(req, { erro: "Este diagnóstico já foi gerado hoje. Abra o link que enviamos por e-mail ou fale com a gente no WhatsApp." }, 429);
  }
  if ((anteriores || []).length >= LIMITE_POR_WHATSAPP) return json(req, { erro: "Você já fez vários diagnósticos hoje. Fale com a gente no WhatsApp para uma análise completa." }, 429);
  const contar = async (filtro: (q: any) => any) => { const { count } = await filtro(db.from(TABELA).select("id", { count: "exact", head: true })); return count || 0; };
  const dezMin = new Date(Date.now() - 10 * 60_000).toISOString();
  const umaHora = new Date(Date.now() - 3_600_000).toISOString();
  const [porEmail, porIpDia, porIp10, globalHora, globalDia] = await Promise.all([
    contar((q) => q.eq("email", email).gte("created_at", desde)),
    ip ? contar((q) => q.eq("ip", ip).gte("created_at", desde)) : 0,
    ip ? contar((q) => q.eq("ip", ip).gte("created_at", dezMin)) : 0,
    contar((q) => q.gte("created_at", umaHora)),
    contar((q) => q.gte("created_at", desde)),
  ]);
  if (porEmail >= LIMITE_POR_EMAIL) return muitas(req, "Você já fez vários diagnósticos hoje com este e-mail. Fale com a gente no WhatsApp para uma análise completa.", 3600);
  if (porIpDia >= LIMITE_POR_IP) return muitas(req, "Muitas análises a partir desta conexão hoje. Tente amanhã ou fale com a gente no WhatsApp.", 3600);
  if (porIp10 >= LIMITE_POR_IP_10MIN) return muitas(req, "Muitas análises seguidas desta conexão. Aguarde alguns minutos e tente de novo.", 600);
  if (globalHora >= LIMITE_GLOBAL_HORA || globalDia >= LIMITE_GLOBAL_DIA) {
    console.warn("limite global atingido", { globalHora, globalDia });
    return muitas(req, "Estamos com muitas análises agora. Tente de novo em alguns minutos ou fale com a gente no WhatsApp.", 900);
  }

  const utm: Record<string, string> = {};
  if (b.utm && typeof b.utm === "object") {
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"]) { const v = txt(b.utm[k], 100); if (v) utm[k] = v; }
  }

  // dispara os robôs em paralelo (o site só se foi informado; senão, procuramos depois no Google e no Instagram)
  const id = crypto.randomUUID();
  const gancho = await ganchoDe(id);
  const tarefas: Record<string, Promise<RunRef> | null> = {
    instagram: instagram ? iniciarRun(ACTORS.instagram, inputInstagram(instagram), APIFY_TOKEN, OPTS(gancho)) : null,
    tiktok: tiktok ? iniciarRun(ACTORS.tiktok, inputTiktok(tiktok), APIFY_TOKEN, OPTS(gancho)) : null,
    google: (async () => { const mn = inputMapsNegocio({ negocio, cidade, bairro, mapsUrl, placeId: await resolverPlaceId(mapsUrl) }); return { ...(await iniciarRun(ACTORS.maps, mn.input, APIFY_TOKEN, OPTS(gancho))), fase: mn.fase }; })(),
    concorrentes: iniciarRun(ACTORS.maps, inputMapsConcorrentes({ segmento, cidade, bairro }), APIFY_TOKEN, OPTS(gancho)),
    site: site ? dispararSite(site, "informado", gancho) : null,
  };
  const runs: Record<string, RunRef> = {};
  await Promise.all(Object.entries(tarefas).map(async ([k, p]) => {
    if (!p) { if (k !== "site") runs[k] = { actor: "", pulado: true }; return; }
    try { runs[k] = await p; } catch (e) { runs[k] = { actor: "", erro: String((e as Error).message).slice(0, 200) }; }
  }));

  const { data, error } = await db.from(TABELA).insert({
    id, status: "scraping", nome, whatsapp, email, consentimento: true,
    negocio, segmento, cidade, bairro, instagram, tiktok, site, maps_url: mapsUrl,
    respostas, apify_runs: runs, ip, user_agent: txt(req.headers.get("user-agent"), 300) || null, utm, pagina_url: paginaUrl,
  }).select("*").single();
  if (error) throw error;
  // pergunta às IAs em segundo plano, junto com os robôs da Apify
  if (OPENROUTER_API_KEY) {
    const tarefa = rodarIA(data).catch((e) => console.error("ia", e));
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(tarefa);
  }
  // avisa a equipe na hora: lead respondido em minutos fecha muito mais
  avisarEquipe("lead_novo", data);
  return json(req, { id: data.id, link: linkDe(data), email: !!RESEND_API_KEY });
}

// ---------------- avisos ----------------

function avisarEquipe(evento: "lead_novo" | "raio_x_pronto", row: any) {
  if (!LEAD_WEBHOOK_URL) return;
  const r = row.resultado || {};
  fetch(LEAD_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      evento, id: row.id, criado_em: row.created_at,
      nome: row.nome, whatsapp: row.whatsapp, email: row.email,
      negocio: row.negocio, segmento: row.segmento, cidade: row.cidade, instagram: row.instagram, site: row.site,
      respostas: row.respostas, utm: row.utm, link_relatorio: linkDe(row),
      ...(evento === "raio_x_pronto" ? {
        nota: r.nota, temperatura: row.temperatura, lead_pontos: row.lead_pontos, motivos: row.qualificacao?.motivos ?? [],
        faca_agora: (r.faca_agora || []).map((x: any) => x.titulo),
        whatsapp_link: `https://wa.me/${row.whatsapp}?text=${encodeURIComponent(`Olá, ${String(row.nome).split(" ")[0]}! Aqui é da Maranata Marketing. Vi o Diagnóstico MK da ${row.negocio} e separei 15 minutos para te mostrar por onde começar. Pode ser hoje?`)}`,
      } : {}),
    }),
  }).catch(() => {});
}

const escHtml = (t: unknown) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

async function enviarEmail(row: any) {
  const link = linkDe(row);
  if (!RESEND_API_KEY || !link || row.avisos_enviados?.email) return;
  const r = row.resultado || {};
  const nota = String(r.nota ?? "").replace(".", ",");
  const acao = r.faca_agora?.[0]?.titulo;
  const zap = `https://wa.me/${WHATSAPP_MARANATA}?text=${encodeURIComponent(r.cta?.mensagem || "")}`;
  // ---- visual do e-mail: tabelas e estilos inline (é o que funciona em Gmail, Outlook e celular) ----
  const primeiroNome = String(row.nome).split(" ")[0];
  const corFaixa: Record<string, string> = { bom: "#16A34A", razoavel: "#CA8A04", atencao: "#EA580C", ruim: "#DC2626" };
  const cor = corFaixa[r.faixa as string] || "#6D3AED";
  const revelacoes: any[] = (r.revelacoes || []).slice(0, 2);
  const acoes: any[] = (r.faca_agora || []).slice(0, 3);
  const SANS = "Arial,Helvetica,sans-serif";
  const cartaoRevelacao = (x: any) => `<tr><td style="padding:0 0 10px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#1A1238" style="background:#1A1238;border-radius:14px"><tr><td style="padding:16px 18px;font-family:${SANS}">
        <div style="font-size:34px;line-height:1.05;font-weight:bold;color:#FFFFFF">${escHtml(x.valor)}</div>
        <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#C9B8FF;margin-top:5px">${escHtml(x.rotulo)}</div>
        <div style="font-size:14px;line-height:1.5;color:#DCD6F2;margin-top:8px">${escHtml(x.texto)}</div>
      </td></tr></table></td></tr>`;
  const linhaAcao = (a: any, i: number) => `<tr>
      <td width="34" valign="top" style="padding:0 0 12px;font-family:${SANS}"><div style="width:26px;height:26px;border-radius:13px;background:#6D3AED;color:#FFFFFF;font-size:13px;font-weight:bold;line-height:26px;text-align:center">${i + 1}</div></td>
      <td valign="top" style="padding:0 0 12px;font-family:${SANS};font-size:15px;line-height:1.4;color:#17132B"><b>${escHtml(a.titulo)}</b><br><span style="font-size:12px;color:#6B6880">Prazo: ${escHtml(a.prazo)}</span></td></tr>`;
  const botao = (href: string, rotulo: string, fundo: string, texto: string) => `<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td bgcolor="${fundo}" style="background:${fundo};border-radius:12px">
      <a href="${escHtml(href)}" target="_blank" style="display:inline-block;padding:15px 28px;font-family:${SANS};font-size:16px;font-weight:bold;color:${texto};text-decoration:none">${rotulo}</a></td></tr></table>`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:#EFEAFB">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#EFEAFB">${escHtml(primeiroNome)}, sua nota é ${escHtml(nota)} de 10. Veja o que descobrimos sobre a ${escHtml(row.negocio)} e o que a concorrência já faz.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EFEAFB" style="background:#EFEAFB"><tr><td align="center" style="padding:24px 12px">
 <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
  <tr><td bgcolor="#14102B" style="background:#14102B;border-radius:18px 18px 0 0;padding:26px 28px 22px;font-family:${SANS}">
    <img src="cid:logo-maranata" alt="Maranata Marketing" width="161" height="40" style="display:block;width:161px;height:40px;border:0;margin:0 0 16px">

    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C9B8FF">Diagnóstico MK · Maranata Marketing</div>
    <div style="font-size:26px;line-height:1.2;font-weight:bold;color:#FFFFFF;margin-top:8px">${escHtml(primeiroNome)}, o diagnóstico da ${escHtml(row.negocio)} está pronto</div>
  </td></tr>
  <tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:28px 28px 8px;font-family:${SANS};color:#17132B">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="120" valign="middle" align="center" style="padding-right:18px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="border-collapse:separate"><tr><td width="88" height="88" align="center" valign="middle" style="width:88px;height:88px;border:8px solid ${cor};border-radius:52px;text-align:center;vertical-align:middle;font-family:${SANS};font-size:34px;line-height:34px;mso-line-height-rule:exactly;font-weight:bold;color:#17132B;padding:0">${escHtml(nota)}</td></tr></table><div style="font-size:12px;color:#6B6880;margin-top:6px">de 10</div></td>
      <td valign="middle" style="font-family:${SANS}"><div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#6B6880">Nota geral da presença digital</div>
        <div style="font-size:19px;line-height:1.3;font-weight:bold;color:#17132B;margin-top:6px">${escHtml(r.veredito || "")}</div></td>
    </tr></table>
  </td></tr>
  ${revelacoes.length ? `<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:22px 28px 4px;font-family:${SANS}">
    <div style="font-size:18px;font-weight:bold;color:#17132B;margin:0 0 4px">O que ninguém te mostrou</div>
    <div style="font-size:13px;color:#6B6880;margin:0 0 14px">Números que só aparecem quando os seus dados são cruzados com os da concorrência.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${revelacoes.map(cartaoRevelacao).join("")}</table></td></tr>` : ""}
  ${acoes.length ? `<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:14px 28px 6px;font-family:${SANS}">
    <div style="font-size:18px;font-weight:bold;color:#17132B;margin:0 0 12px">Comece por aqui</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${acoes.map(linhaAcao).join("")}</table></td></tr>` : ""}
  <tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:10px 28px 26px;font-family:${SANS};text-align:center">
    ${botao(link, "Abrir meu relatório completo", "#6D3AED", "#FFFFFF")}
    <div style="font-size:12px;color:#6B6880;margin-top:10px">O relatório tem o plano de ação completo, o comparativo com a concorrência e o PDF para baixar.</div>
  </td></tr>
  <tr><td bgcolor="#F5F1FF" style="background:#F5F1FF;padding:24px 28px;font-family:${SANS};text-align:center;border-top:1px solid #E3D9FF">
    <div style="font-size:18px;line-height:1.3;font-weight:bold;color:#17132B">Você não precisa resolver isso sozinho</div>
    <div style="font-size:14px;line-height:1.55;color:#4A4566;margin:8px 0 16px">Em 15 minutos, um especialista da Maranata mostra quem cuida de cada item, em que ordem e quanto tempo leva até os primeiros resultados. É gratuito.</div>
    ${botao(zap, "Agendar minha revisão grátis", "#22C55E", "#07210F")}
  </td></tr>
  <tr><td bgcolor="#14102B" style="background:#14102B;border-radius:0 0 18px 18px;padding:20px 28px;font-family:${SANS};text-align:center">
    <div style="font-size:13px;color:#DCD6F2"><b style="color:#FFFFFF">Maranata Marketing</b> · <a href="${escHtml(SITE_MARANATA)}" style="color:#C9B8FF;text-decoration:underline">${escHtml(String(SITE_MARANATA).replace(/^https?:\/\//, ""))}</a></div>
    <div style="font-size:13px;color:#DCD6F2;margin-top:8px">Fale com a gente por e-mail: <a href="mailto:contato@maranatamarketing.com" style="color:#C9B8FF;font-weight:bold;text-decoration:underline">contato@maranatamarketing.com</a></div>
    <div style="font-size:13px;color:#DCD6F2;margin-top:8px">Código do seu diagnóstico: <b style="color:#FFFFFF;letter-spacing:1px">${escHtml(String(row.id).slice(0, 8).toUpperCase())}</b></div>
    <div style="font-size:11px;line-height:1.6;color:#8E86B5;margin-top:8px">Você recebeu este e-mail porque pediu o Diagnóstico MK da ${escHtml(row.negocio)}. Guarde-o: o link abre o seu relatório completo. Ao falar com a gente, informe o código acima.</div>
  </td></tr>
 </table>
</td></tr></table></body></html>`;
  const texto = [
    `${primeiroNome}, o diagnóstico da ${row.negocio} está pronto.`,
    `Nota geral: ${nota} de 10. ${r.veredito || ""}`,
    ...revelacoes.map((x) => `- ${x.valor} ${x.rotulo}: ${x.texto}`),
    acoes.length ? `Comece por aqui:\n${acoes.map((a, i) => `${i + 1}. ${a.titulo} (${a.prazo})`).join("\n")}` : "",
    `Abra o relatório completo: ${link}`,
    `Agende a revisão gratuita de 15 minutos: ${zap}`,
    `Maranata Marketing · ${SITE_MARANATA}`,
    `Contato por e-mail: contato@maranatamarketing.com`,
    `Código do seu diagnóstico: ${String(row.id).slice(0, 8).toUpperCase()}`,
  ].filter(Boolean).join("\n\n");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({ from: EMAIL_REMETENTE, to: [row.email, ...(EMAIL_COPIA && EMAIL_COPIA.toLowerCase() !== String(row.email).toLowerCase() ? [EMAIL_COPIA] : [])], ...(EMAIL_COPIA ? { reply_to: EMAIL_COPIA } : {}), subject: `${primeiroNome}, sua nota é ${nota} de 10: diagnóstico da ${row.negocio}`, html, text: texto,
        attachments: [{ filename: "logo-maranata.png", content: LOGO_EMAIL_PNG_BASE64, content_type: "image/png", content_id: "logo-maranata" }] }),
    });
    if (res.ok) await db.from(TABELA).update({ avisos_enviados: { ...(row.avisos_enviados || {}), email: new Date().toISOString() } }).eq("id", row.id);
    else console.error("email", res.status, await res.text());
  } catch (e) { console.error("email", e); }
}

// ---------------- POST ?avancar: a Apify avisa que um robô terminou ----------------

async function avancar(req: Request, u: URL) {
  const id = u.searchParams.get("avancar") || "";
  if (!UUID.test(id) || u.searchParams.get("k") !== await chave(id)) return json(req, { ok: false }, 403);
  try { await processar(id, true); } catch (e) { console.error("avancar", e); }
  return json(req, { ok: true });
}

// ---------------- presença em IA: roda em paralelo e avisa como se fosse mais um robô ----------------
// rate limit das consultas às IAs (cada uma custa ~US$ 0,05): acima disso, o diagnóstico sai sem o card de IA e não gasta nada
const LIMITE_IA_MINUTO = Number(env("LIMITE_IA_MINUTO", "5"));
const LIMITE_IA_HORA = Number(env("LIMITE_IA_HORA", "20"));
async function rodarIA(row: any) {
  // 1 consulta por diagnóstico: só segue quem conseguir marcar "rodando" num diagnóstico que ainda não tem consulta
  const { data: trava } = await db.from(TABELA).update({ ia: { rodando: true, desde: new Date().toISOString() } })
    .eq("id", row.id).is("ia", null).select("id");
  if (!trava?.length) return;
  const contar = async (desdeMs: number) => {
    const { count } = await db.from(TABELA).select("id", { count: "exact", head: true })
      .not("ia", "is", null).gte("created_at", new Date(Date.now() - desdeMs).toISOString());
    return count || 0; // inclui este diagnóstico
  };
  const [noMinuto, naHora] = await Promise.all([contar(60_000), contar(3_600_000)]);
  let ia: unknown;
  if (noMinuto > LIMITE_IA_MINUTO || naHora > LIMITE_IA_HORA) {
    console.warn("rate limit das consultas às IAs", { noMinuto, naHora });
    ia = { pulado: true, motivo: "limite" };
  } else {
    ia = await verificarPresencaIA(
      { negocio: row.negocio, segmento: row.segmento, cidade: row.cidade, site: row.site, instagram: row.instagram },
      OPENROUTER_API_KEY,
    );
  }
  await db.from(TABELA).update({ ia }).eq("id", row.id);
  // se os robôs já terminaram, é este aviso que monta o relatório
  try { await processar(row.id, true); } catch (e) { console.error("ia processar", e); }
}

// ---------------- ÁREA INTERNA (login da equipe) ----------------
// e-mail da equipe (convite e nova senha): pelo Resend, com a logo anexada como nos e-mails do relatório
async function enviarEmailEquipe(para: string, assunto: string, html: string, texto: string) {
  if (!RESEND_API_KEY) { console.error("email equipe: sem RESEND_API_KEY"); return false; }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({ from: EMAIL_REMETENTE, to: [para], subject: assunto, html, text: texto,
        attachments: [{ filename: "logo-maranata.png", content: LOGO_EMAIL_PNG_BASE64, content_type: "image/png", content_id: "logo-maranata" }] }),
    });
    if (!res.ok) console.error("email equipe", res.status, await res.text());
    return res.ok;
  } catch (e) { console.error("email equipe", e); return false; }
}
const areaInterna = criarAreaInterna({
  db, json, estourou, muitas, ipDe, enviarEmail: enviarEmailEquipe,
  supabaseUrl: env("SUPABASE_URL"), anonKey: env("SUPABASE_ANON_KEY"),
  paginaInterna: env("PAGINA_INTERNA", "https://diagnostico.maranatamarketing.com/interno"),
  emailPrimeiroAdmin: EMAIL_COPIA,
});

// ---------------- GET ?interno: plano de ação completo, só para a equipe ----------------
// Pede o ID do diagnóstico e a chave da equipe (secret INTERNO_CHAVE), enviada no cabeçalho x-chave-interna.
// Recalcula a auditoria a partir dos dados salvos: funciona também para diagnósticos feitos antes desta consulta existir.
const INTERNO_CHAVE = env("INTERNO_CHAVE");
async function iguais(a: string, b: string) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
async function consultarInterno(req: Request, u: URL) {
  const naoAchou = () => json(req, { erro: "Não encontrado." }, 404);
  if (!INTERNO_CHAVE || INTERNO_CHAVE.length < 16) return naoAchou();                      // sem chave configurada, a consulta não existe
  if (!(await iguais(req.headers.get("x-chave-interna") || "", INTERNO_CHAVE))) return json(req, { erro: "Chave inválida." }, 401);
  // aceita o ID completo ou o código de 8 letras que aparece no relatório, no PDF, no e-mail e no WhatsApp
  const id = (u.searchParams.get("interno") || "").trim().toLowerCase();
  let row: any = null;
  if (UUID.test(id)) {
    ({ data: row } = await db.from(TABELA).select("*").eq("id", id).maybeSingle());
  } else if (/^[0-9a-f]{8}$/.test(id)) {
    const { data } = await db.from(TABELA).select("*").gte("id", `${id}-0000-0000-0000-000000000000`).lte("id", `${id}-ffff-ffff-ffff-ffffffffffff`).limit(2);
    if (data && data.length > 1) return json(req, { erro: "Mais de um diagnóstico com esse código. Use o ID completo." }, 409);
    row = data?.[0] ?? null;
  } else return json(req, { erro: "Informe o código de 8 caracteres ou o ID completo." }, 400);
  if (!row) return naoAchou();
  if (row.status !== "done" || !row.dados) return json(req, { erro: "Este diagnóstico ainda não terminou." }, 409);
  const a = auditar(row.dados, row.respostas || {}, { negocio: row.negocio, segmento: row.segmento, cidade: row.cidade });
  const r = json(req, {
    id: row.id, codigo: String(row.id).slice(0, 8).toUpperCase(), criado_em: row.created_at,
    lead: { nome: row.nome, whatsapp: row.whatsapp, email: row.email },
    empresa: { negocio: row.negocio, segmento: row.segmento, cidade: row.cidade, instagram: row.instagram, tiktok: row.tiktok, site: row.site },
    nota: a.nota, rotulo: a.rotulo, veredito: a.veredito, resumo: a.resumo, etica: a.etica,
    plano_interno: a.plano_interno, link_relatorio: linkDe(row),
  });
  for (const [k, v] of Object.entries({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" })) r.headers.set(k, v);
  return r;
}

// ---------------- GET ?stats: prova social ----------------

let cacheStats: { t: number; n: number } | null = null; // a capa de todo visitante pede isso: 1 consulta ao banco por minuto basta
async function estatisticas(req: Request) {
  if (!cacheStats || Date.now() - cacheStats.t > 60_000) {
    const { count } = await db.from(TABELA).select("id", { count: "exact", head: true }).eq("status", "done");
    cacheStats = { t: Date.now(), n: count || 0 };
  }
  const count = cacheStats.n;
  return new Response(JSON.stringify({ analisadas: count || 0 }), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=600", ...cors(req) },
  });
}

// ---------------- GET: consulta e avança ----------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const estado = (r?: RunRef) => !r ? "aguardando" : r.pulado ? "pulado" : r.erro || !r.runId ? "falhou"
  : r.status && TERMINAL.includes(r.status) ? (r.status === "SUCCEEDED" ? "ok" : "falhou") : "rodando";

async function consultar(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!UUID.test(id)) return json(req, { erro: "Diagnóstico MK não encontrado." }, 404);
  const r = await processar(id);
  // relatório com dados pessoais: nada de cache compartilhado nem de indexação em buscadores
  const privado = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
  const resp = r ? json(req, r) : json(req, { erro: "Diagnóstico MK não encontrado." }, 404);
  for (const [k, v] of Object.entries(privado)) resp.headers.set(k, v);
  return resp;
}

// quando a Apify foi consultada por último para cada diagnóstico: várias abas abertas (ou alguém repetindo a consulta)
// não multiplicam as chamadas à Apify. O aviso da própria Apify (?avancar) sempre consulta.
const ultimaChecagem = new Map<string, number>();
async function processar(id: string, forcar = false): Promise<Record<string, unknown> | null> {
  let { data: row } = await db.from(TABELA).select("*").eq("id", id).maybeSingle();
  if (!row) return null;

  const agora = Date.now();
  const checarApify = forcar || agora - (ultimaChecagem.get(id) || 0) > 5_000;
  if (checarApify) ultimaChecagem.set(id, agora);
  if (ultimaChecagem.size > 2000) for (const [k, t] of ultimaChecagem) if (agora - t > 15 * 60_000) ultimaChecagem.delete(k);
  if (row.status === "collecting" && (!row.lock_at || agora - Date.parse(row.lock_at) > 120_000)) {
    row = (await mudar(row, "collecting", { status: "scraping" })) ?? row;
  }

  if (row.status === "scraping") {
    const runs: Record<string, RunRef> = row.apify_runs || {};
    await Promise.all(Object.values(runs).map(async (r) => {
      if (estado(r) !== "rodando" || !checarApify) return;
      try { r.status = await statusRun(r.runId!, APIFY_TOKEN); } catch { /* tenta na próxima */ }
    }));
    const progresso: Record<string, string> = {};
    for (const k of ["google", "concorrentes", "instagram", "tiktok", "site"]) progresso[k] = estado(runs[k]);

    // Google em 2 etapas (sem link do perfil): terminada a busca pelo nome, escolhemos o lugar que é a empresa
    // e lemos só ele por completo (avaliações e detalhes). O robô da 2ª etapa avisa quando terminar, como os outros.
    if (runs.google?.fase === "busca" && progresso.google === "ok") {
      const achados = await itensDe(runs.google, 10);
      const lugar = melhorLugar(achados || [], row.negocio);
      if (lugar?.placeId) {
        try {
          runs.google = { ...(await iniciarRun(ACTORS.maps, inputMapsNegocio({ negocio: row.negocio, cidade: row.cidade, placeId: lugar.placeId }).input, APIFY_TOKEN, OPTS(await ganchoDe(id)))), fase: "detalhe" };
        } catch (e) { console.error("google detalhe", e); runs.google.fase = "detalhe"; }   // sem a 2ª etapa, fica com o que a busca trouxe
      } else runs.google.fase = "detalhe";                                                    // nenhum lugar bate: o relatório usa a busca
      progresso.google = estado(runs.google);
      await db.from(TABELA).update({ apify_runs: runs }).eq("id", id).eq("status", "scraping");
      if (progresso.google === "rodando") return { id, status: "processando", etapa: "coletando", progresso };
    }

    // sem site informado: quando Google e Instagram terminam, procuramos o site neles e mandamos a Apify ler
    if (!runs.site && ["google", "instagram"].every((k) => progresso[k] !== "rodando")) {
      runs.site = await descobrirSite(runs, await ganchoDe(id));
      progresso.site = estado(runs.site);
      await db.from(TABELA).update({ apify_runs: runs }).eq("id", id).eq("status", "scraping");
      // só espera se um robô do site começou (ele avisa quando terminar). Sem site encontrado, segue para montar agora:
      // se este era o último aviso da Apify, ninguém mais chamaria a função e o relatório ficaria parado.
      if (progresso.site === "rodando") return { id, status: "processando", etapa: "coletando", progresso };
    }

    // a consulta às IAs também precisa terminar (ela avisa sozinha); depois de 2 minutos segue sem ela
    const iaPendente = !!OPENROUTER_API_KEY && (row.ia == null || row.ia?.rodando) && agora - Date.parse(row.created_at) < 120_000;
    progresso.ia = !OPENROUTER_API_KEY ? "pulado" : iaPendente ? "rodando" : "ok";
    const todos = Object.values(progresso).every((p) => p !== "rodando" && p !== "aguardando");
    const estourou = agora - Date.parse(row.created_at) > TEMPO_MAX_ROBOS_MS;
    if (!todos && !estourou) {
      await db.from(TABELA).update({ apify_runs: runs }).eq("id", id).eq("status", "scraping");
      return { id, status: "processando", etapa: "coletando", progresso };
    }
    const meu = await mudar(row, "scraping", { status: "collecting", lock_at: new Date().toISOString(), apify_runs: runs });
    if (!meu) return { id, status: "processando", etapa: "montando", progresso };
    if (estourou) await Promise.all(Object.values(runs).filter((r) => estado(r) === "rodando").map((r) => abortarRun(r.runId!, APIFY_TOKEN)));
    row = await montar(meu, runs);
  }

  if (row.status === "done") return { id, status: "pronto", resultado: row.resultado, link: linkDe(row) };
  if (row.status === "error") return { id, status: "erro", erro: "Não conseguimos concluir seu Diagnóstico MK. Fale com a gente no WhatsApp que fazemos manualmente." };
  return { id, status: "processando", etapa: "montando" };
}

async function mudar(row: any, de: string, campos: Record<string, unknown>) {
  const { data } = await db.from(TABELA).update(campos).eq("id", row.id).eq("status", de).select("*");
  return data && data.length ? data[0] : null;
}

async function itensDe(r?: RunRef, limite = 50): Promise<any[] | null> {
  if (!r || r.pulado || r.erro || !r.datasetId) return null;
  try { return await itensDataset(r.datasetId, APIFY_TOKEN, limite); } catch { return null; }
}

async function descobrirSite(runs: Record<string, RunRef>, gancho?: string): Promise<RunRef> {
  const [gm, ig] = await Promise.all([itensDe(runs.google, 3), itensDe(runs.instagram, 2)]);
  const candidatos: [string | null | undefined, string][] = [
    [gm?.find((x) => x?.website)?.website, "perfil do Google"],
    [ig?.[0]?.externalUrl, "link da bio do Instagram"],
  ];
  let linkBio: RunRef | null = null;
  for (const [u, origem] of candidatos) {
    const n = normalizarUrl(u);
    if (!n) continue;
    const t = tipoDeLink(n);
    if (t === "site") return await dispararSite(n, origem, gancho);
    if (!linkBio) linkBio = { actor: "", pulado: true, url: n, origem, tipo: t };
  }
  return linkBio ?? { actor: "", pulado: true, tipo: "nenhum" };
}

async function montar(row: any, runs: Record<string, RunRef>) {
  try {
    const pegar = async (k: string, limite: number) => {
      const r = runs[k];
      if (!r || r.pulado) return { pulado: true, itens: [] as any[] };
      const itens = await itensDe(r, limite);
      if (itens === null || (!itens.length && r.status !== "SUCCEEDED")) return { falhou: true, itens: [] as any[] };
      return { itens };
    };
    const [ig, tt, gm, cc, st] = await Promise.all([pegar("instagram", 5), pegar("tiktok", 20), pegar("google", 5), pegar("concorrentes", 10), pegar("site", 10)]);

    const dados: any = {};
    dados.instagram = ig.pulado ? { pulado: true } : ig.falhou ? { falhou: true } : normalizarInstagram(ig.itens);
    dados.tiktok = tt.pulado ? { pulado: true } : tt.falhou ? { falhou: true } : normalizarTiktok(tt.itens);
    dados.google = gm.falhou ? { falhou: true } : normalizarMapsNegocio(gm.itens, row.negocio, !!row.maps_url);
    dados.concorrentes = cc.falhou ? { falhou: true } : normalizarConcorrentes(cc.itens, dados.google);
    const rs = runs.site;
    dados.site = !rs || rs.pulado
      ? { tem_site: false, tipo: rs?.tipo || null, url: rs?.url || null, origem: rs?.origem || null }
      : normalizarSite(st.itens, rs);
    dados.ia = row.ia?.consultado ? row.ia : { pulado: true, motivo: row.ia?.motivo || (row.ia?.rodando ? "demorou" : "sem consulta") };

    const ctx = { negocio: row.negocio, segmento: row.segmento, cidade: row.cidade };
    // o plano interno (passo a passo) NÃO entra no resultado: o resultado é o que o lead vê. A equipe o recalcula pela consulta interna.
    const { plano_interno: _interno, ...a } = auditar(dados, row.respostas || {}, ctx);
    const codigo = String(row.id).slice(0, 8).toUpperCase();
    const handle = dados.instagram?.encontrado ? `@${dados.instagram.username}` : row.negocio;

    const q = qualificar(row.respostas || {}, a.nota, dados);

    // o que o lead preencheu no quiz, incluindo os dados de contato (aparecem na página 2 do relatório)
    const rr: Record<string, string> = row.respostas || {};
    const resp = (k: string) => (rr[k] && ROTULOS_RESPOSTAS[k]?.[rr[k]]) || null;
    const igUser = String(row.instagram || "").replace(/^@/, "");
    const ttUser = String(row.tiktok || "").replace(/^@/, "");
    const zapDigitos = String(row.whatsapp || "").replace(/\D/g, "");
    const zapBonito = /^55\d{2}9?\d{8}$/.test(zapDigitos)
      ? `+55 ${zapDigitos.slice(2, 4)} ${zapDigitos.slice(4, -4)}-${zapDigitos.slice(-4)}`
      : (zapDigitos ? `+${zapDigitos}` : String(row.whatsapp || ""));
    const informado: { grupo: string; rotulo: string; valor: string; link?: string }[] = [
      { grupo: "Seus dados", rotulo: "Nome", valor: String(row.nome || "") },
      { grupo: "Seus dados", rotulo: "WhatsApp", valor: zapBonito },
      { grupo: "Seus dados", rotulo: "E-mail", valor: String(row.email || "") },
      { grupo: "A empresa", rotulo: "Nome", valor: row.negocio },
      { grupo: "A empresa", rotulo: "Ramo", valor: row.segmento },
      { grupo: "A empresa", rotulo: "Cidade", valor: [row.bairro, row.cidade].filter(Boolean).join(", ") },
      igUser ? { grupo: "Presença online", rotulo: "Instagram", valor: `@${igUser}`, link: `https://www.instagram.com/${igUser}/` } : null,
      ttUser ? { grupo: "Presença online", rotulo: "TikTok", valor: `@${ttUser}`, link: `https://www.tiktok.com/@${ttUser}` } : null,
      row.site ? { grupo: "Presença online", rotulo: "Site", valor: String(row.site).replace(/^https?:\/\//, "").replace(/\/$/, ""), link: /^https?:\/\//i.test(row.site) ? row.site : `https://${row.site}` } : { grupo: "Presença online", rotulo: "Site", valor: "Não informou" },
      row.maps_url ? { grupo: "Presença online", rotulo: "Perfil no Google", valor: "Link informado", link: /^https?:\/\//i.test(row.maps_url) ? row.maps_url : undefined } : { grupo: "Presença online", rotulo: "Perfil no Google", valor: resp("tem_google") || "Procuramos pelo nome" },
      resp("origem_clientes") ? { grupo: "Clientes e momento", rotulo: "De onde vêm os clientes", valor: resp("origem_clientes")! } : null,
      resp("agendamento") ? { grupo: "Clientes e momento", rotulo: "Como agendam", valor: resp("agendamento")! } : null,
      resp("responde_avaliacoes") ? { grupo: "Clientes e momento", rotulo: "Responde avaliações", valor: resp("responde_avaliacoes")! } : null,
      resp("tempo_resposta") ? { grupo: "Clientes e momento", rotulo: "Tempo de resposta", valor: resp("tempo_resposta")! } : null,
      resp("anuncios") ? { grupo: "Clientes e momento", rotulo: "Anúncios", valor: resp("anuncios")! } : null,
      resp("mede_resultados") ? { grupo: "Clientes e momento", rotulo: "Mede os resultados", valor: resp("mede_resultados")! } : null,
      resp("investimento") ? { grupo: "Clientes e momento", rotulo: "Investimento em marketing", valor: resp("investimento")! } : null,
      resp("disposto_investir") ? { grupo: "Clientes e momento", rotulo: "Disposto a investir", valor: resp("disposto_investir")! } : null,
      resp("faturamento") ? { grupo: "Clientes e momento", rotulo: "Faturamento mensal", valor: resp("faturamento")! } : null,
      resp("objetivo") ? { grupo: "Clientes e momento", rotulo: "Objetivo em 90 dias", valor: resp("objetivo")! } : null,
      rr.desafio ? { grupo: "Clientes e momento", rotulo: "Maior desafio", valor: rr.desafio } : null,
    ].filter(Boolean) as any[];

    const resultado = {
      versao: 3,
      link: linkDe(row),
      gerado_em: new Date().toISOString(),
      codigo,
      nome: String(row.nome).split(" ")[0],
      negocio: row.negocio,
      segmento: row.segmento,
      cidade: row.cidade,
      titulo: handle,
      fontes: [
        dados.instagram?.encontrado && "Instagram", dados.google?.encontrado && "Google", (dados.site?.tem_site && dados.site.online !== false) && "site",
        dados.tiktok?.encontrado && "TikTok", dados.concorrentes?.total_listados && `${dados.concorrentes.concorrentes.length} concorrentes`,
      ].filter(Boolean),
      ...a,
      informado,
      busca: { termo: `${row.segmento} em ${row.cidade}`, posicao: dados.concorrentes?.posicao_negocio ?? null },
      voce: dados.google?.encontrado ? { titulo: row.negocio, nota: dados.google.nota, avaliacoes: dados.google.avaliacoes, tem_site: !!(dados.site?.tem_site && dados.site.online !== false) } : null,
      concorrentes: dados.concorrentes?.concorrentes ?? [],
      avisos: [
        dados.google?.encontrado && dados.google.confianca === "baixa" ? `No Google encontramos "${dados.google.titulo}". Se não for a sua empresa, nos avise no WhatsApp que refazemos.` : null,
        dados.google?.falhou ? "Não conseguimos ler o Google Maps agora; essa parte ficou de fora da nota." : null,
        dados.instagram?.falhou ? "Não conseguimos ler o Instagram agora; essa parte ficou de fora da nota." : null,
        dados.tiktok?.falhou ? "Não conseguimos ler o TikTok agora; essa parte ficou de fora da nota." : null,
      ].filter(Boolean),
      cta: {
        whatsapp: WHATSAPP_MARANATA,
        site: SITE_MARANATA,
        mensagem: `Olá! Fiz o Diagnóstico MK da ${row.negocio} (código ${codigo}) e tirei ${String(a.nota).replace(".", ",")} de 10. Quero agendar a revisão gratuita de 15 minutos${a.faca_agora[0] ? `, começando por: ${a.faca_agora[0].titulo.charAt(0).toLowerCase() + a.faca_agora[0].titulo.slice(1)}` : ""}.`,
      },
    };

    const { data } = await db.from(TABELA)
      .update({ dados, score: Math.round(a.nota * 10), resultado, status: "done", lock_at: null, temperatura: q.temperatura, lead_pontos: q.pontos, qualificacao: q })
      .eq("id", row.id).select("*").single();

    if (data) {
      avisarEquipe("raio_x_pronto", data);
      await enviarEmail(data);
      // privacidade: o que precisávamos já está no relatório; as cópias brutas no fornecedor são apagadas
      await Promise.all(Object.values(runs).filter((r) => r && !r.pulado).map((r) => apagarColeta(r, APIFY_TOKEN)));
    }
    return data;
  } catch (e) {
    console.error("montar", e);
    const { data } = await db.from(TABELA).update({ status: "error", erro: String((e as Error).message).slice(0, 500) }).eq("id", row.id).select("*").single();
    return data;
  }
}
