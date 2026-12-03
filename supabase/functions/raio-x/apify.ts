// Toda a coleta do Diagnóstico MK é feita pela Apify: Instagram, TikTok, Google Maps,
// concorrentes e o site. Docs da API: https://docs.apify.com/api/v2

const BASE = "https://api.apify.com/v2";

export const ACTORS = {
  instagram: "apify/instagram-profile-scraper",
  tiktok: "apidojo/tiktok-profile-scraper",
  maps: "vortex_data/google-maps",
  site: "apify/cheerio-scraper",
} as const;

export type RunRef = {
  actor: string;
  runId?: string;
  datasetId?: string;
  status?: string;
  erro?: string;
  pulado?: boolean;
  url?: string;
  origem?: string;
  tipo?: string;
  fase?: string;     // Google Maps: "busca" (10 lugares, sem avaliações) ou "detalhe" (o perfil da empresa)
};

export const TERMINAL = ["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"];

// ---------------- utilidades ----------------

export function limparHandle(v?: string | null): string | null {
  if (!v) return null;
  let s = String(v).trim();
  if (!s) return null;
  const m = s.match(/(?:instagram\.com|tiktok\.com)\/@?([A-Za-z0-9._-]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@+/, "").replace(/[/?#].*$/, "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{1,40}$/.test(s)) return null;
  return s;
}

export function normalizarUrl(u?: string | null): string | null {
  if (!u) return null;
  let s = String(u).trim();
  if (!s) return null;
  // com ou sem protocolo (e até "http://" ou "https//" digitado errado), sempre lemos em https
  s = "https://" + s.replace(/^[a-z]*:?\/*\/+/i, "").replace(/^https?:?\/*/i, "").replace(/^\/+/, "");
  try {
    const url = new URL(s);
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const LINK_BIO = /(linktr\.ee|beacons\.ai|bio\.link|linkbio|taplink|lnk\.bio|campsite\.bio|linkin\.bio|msha\.ke|carrd\.co|instabio|solo\.to|linkme\.bio|allmylinks)/i;
const WHATS_LINK = /(wa\.me\/|api\.whatsapp\.com|web\.whatsapp\.com|whatsapp:\/\/|wa\.link)/i;
const REDES = /(instagram\.com|facebook\.com|tiktok\.com|fb\.me|youtube\.com|linkedin\.com)/i;
const AGENDA_LINK = /(booksy|trinks|avec\.|calendly|appbarber|doctoralia|simplesagenda|agendor|cal\.com|agenda)/i;

export function tipoDeLink(u: string): "site" | "link_bio" | "whatsapp" | "rede_social" | "agendamento" {
  if (WHATS_LINK.test(u)) return "whatsapp";
  if (LINK_BIO.test(u)) return "link_bio";
  if (REDES.test(u)) return "rede_social";
  if (AGENDA_LINK.test(u)) return "agendamento";
  return "site";
}

export function hostDe(u?: string | null): string | null {
  try { return u ? new URL(normalizarUrl(u) || "").hostname.replace(/^www\./, "") : null; } catch { return null; }
}

export function diasDesde(data?: string | number | null): number | null {
  if (data === undefined || data === null || data === "") return null;
  const t = typeof data === "number" ? (data < 1e12 ? data * 1000 : data) : Date.parse(String(data));
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
}

function dataCurta(data?: string | number | null): string | null {
  if (data === undefined || data === null || data === "") return null;
  const t = typeof data === "number" ? (data < 1e12 ? data * 1000 : data) : Date.parse(String(data));
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function media(nums: number[]): number | null {
  const v = nums.filter((n) => Number.isFinite(n));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
const arred = (n: number | null, c = 1) => (n === null || !Number.isFinite(n) ? null : Math.round(n * 10 ** c) / 10 ** c);

export function semelhancaNomes(a: string, b: string, modo: "contido" | "jaccard" = "contido"): number {
  const norm = (s: string) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
      .filter((w) => w.length > 1 && !["de", "da", "do", "das", "dos", "e", "the"].includes(w));
  const A = new Set(norm(a)), B = new Set(norm(b));
  if (!A.size || !B.size) return 0;
  let comum = 0;
  for (const w of A) if (B.has(w)) comum++;
  if (modo === "jaccard") return comum / (A.size + B.size - comum);
  return comum / Math.min(A.size, B.size);
}

// ---------------- chamadas à API ----------------

async function apifyFetch(path: string, token: string, init: RequestInit = {}, timeoutMs = 20_000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
    });
    const txt = await res.text();
    let json: any = null;
    try { json = JSON.parse(txt); } catch { /* ignore */ }
    if (!res.ok) throw new Error(`Apify ${res.status}: ${json?.error?.message || txt.slice(0, 200)}`);
    return json;
  } finally {
    clearTimeout(t);
  }
}

export async function iniciarRun(
  actor: string,
  input: Record<string, unknown>,
  token: string,
  opts: { timeoutSecs?: number; memoryMbytes?: number; maxChargeUsd?: number; webhookUrl?: string } = {},
): Promise<RunRef> {
  const q = new URLSearchParams();
  q.set("timeout", String(opts.timeoutSecs ?? 180));
  if (opts.memoryMbytes) q.set("memory", String(opts.memoryMbytes));
  if (opts.maxChargeUsd) q.set("maxTotalChargeUsd", String(opts.maxChargeUsd));
  // quando o robô termina (com sucesso ou não), a Apify avisa a nossa função: o relatório
  // fica pronto mesmo que a pessoa tenha fechado a página
  if (opts.webhookUrl) {
    q.set("webhooks", btoa(JSON.stringify([{
      eventTypes: ["ACTOR.RUN.SUCCEEDED", "ACTOR.RUN.FAILED", "ACTOR.RUN.ABORTED", "ACTOR.RUN.TIMED_OUT"],
      requestUrl: opts.webhookUrl,
    }])));
  }
  const j = await apifyFetch(`/acts/${actor.replace("/", "~")}/runs?${q}`, token, { method: "POST", body: JSON.stringify(input) });
  return { actor, runId: j?.data?.id, datasetId: j?.data?.defaultDatasetId, status: j?.data?.status };
}

export async function statusRun(runId: string, token: string): Promise<string> {
  const j = await apifyFetch(`/actor-runs/${runId}`, token, {}, 10_000);
  return j?.data?.status ?? "UNKNOWN";
}

export async function abortarRun(runId: string, token: string) {
  try { await apifyFetch(`/actor-runs/${runId}/abort`, token, { method: "POST" }, 8_000); } catch { /* ok */ }
}

// apaga as cópias temporárias que ficaram no fornecedor de coleta (resultado e execução)
export async function apagarColeta(r: RunRef, token: string) {
  if (r.datasetId) { try { await apifyFetch(`/datasets/${r.datasetId}`, token, { method: "DELETE" }, 8_000); } catch { /* o prazo de retenção do fornecedor cuida do resto */ } }
  if (r.runId) { try { await apifyFetch(`/actor-runs/${r.runId}`, token, { method: "DELETE" }, 8_000); } catch { /* idem */ } }
}

export async function itensDataset(datasetId: string, token: string, limit = 50): Promise<any[]> {
  const j = await apifyFetch(`/datasets/${datasetId}/items?clean=true&format=json&limit=${limit}`, token, {}, 20_000);
  return Array.isArray(j) ? j : [];
}

// ---------------- entradas de cada robô ----------------

export function inputInstagram(handle: string) {
  return { usernames: [handle], includeAboutSection: false };
}

// Entrada do apidojo/tiktok-profile-scraper: os 12 vídeos mais recentes, sem os fixados (que costumam ser antigos)
export function inputTiktok(handle: string) {
  return { usernames: [handle], maxPostsPerProfile: 12, maxItems: 12, profileSorting: "latest", excludePinnedPosts: true };
}

function localizacao(cidade: string, bairro?: string | null) {
  const c = cidade.replace(/\s*[-/]\s*/g, ", ");
  const pais = /portugal|lisboa|porto|setúbal|setubal|montijo|alcochete|braga|coimbra|faro/i.test(c) ? "Portugal" : "Brasil";
  return [bairro?.trim(), c, /brasil|portugal/i.test(c) ? null : pais].filter(Boolean).join(", ");
}

// Link curto "share.google/..." (botão Compartilhar do Google): abre uma página que traz o ID do local (ChIJ...)
export async function resolverPlaceId(url: string | null | undefined): Promise<string | null> {
  if (!url || !/^https?:\/\/share\.google\//i.test(url)) return null;
  try {
    const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8_000), headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36", "accept-language": "pt-BR,pt;q=0.9" } });
    const html = await r.text();
    return html.match(/ChIJ[A-Za-z0-9_-]{20,40}/)?.[0] || null;
  } catch { return null; }
}

// Entrada do vortex_data/google-maps (campos: languages, locationQueries, maxReviewsPerPlace, extractPlaceDetails…)
// O vortex_data exige maxCrawledPlacesPerSearch >= 10 (em qualquer modo). Com placeId ou link do perfil ele lê 1 lugar só;
// numa busca por nome traria 10 lugares, cada um com 20 avaliações (caro). Por isso a busca por nome vem em 2 etapas:
// "busca" (10 lugares, sem avaliações) e depois "detalhe" (só o lugar escolhido, com avaliações) — ver processar() no index.ts.
export function inputMapsNegocio(p: { negocio: string; cidade: string; bairro?: string | null; mapsUrl?: string | null; placeId?: string | null }): { input: Record<string, unknown>; fase: "detalhe" | "busca" } {
  const detalhe = { languages: ["pt-BR"], maxReviewsPerPlace: 20, reviewsSort: "newest", maxPhotosPerPlace: 0, extractPlaceDetails: true, extractContactsFromWebsite: false, skipClosedPlaces: false, maxCrawledPlacesPerSearch: 10 };
  if (p.placeId) return { input: { ...detalhe, placeIds: [p.placeId] }, fase: "detalhe" };
  const u = p.mapsUrl || "";
  // link do Maps (completo, curto ou g.page): lemos direto o perfil (os links curtos o próprio robô segue)
  if (/^https?:\/\/((www|maps)\.)?(google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|g\.page)/i.test(u)) {
    return { input: { ...detalhe, startUrls: [{ url: u }] }, fase: "detalhe" };
  }
  // sem link do perfil: busca barata pelo nome (o nome exato do link de busca do Google, se houver)
  const q = (() => { try { const x = new URL(u); return /google\./i.test(x.hostname) ? (x.searchParams.get("q") || "") : ""; } catch { return ""; } })().trim();
  return {
    input: { languages: ["pt-BR"], maxReviewsPerPlace: 0, maxPhotosPerPlace: 0, extractPlaceDetails: false, extractContactsFromWebsite: false, skipClosedPlaces: false,
      maxCrawledPlacesPerSearch: 10, searchStringsArray: [(q || p.negocio).slice(0, 120)], locationQueries: [localizacao(p.cidade, p.bairro)] },
    fase: "busca",
  };
}

// o lugar da lista que é a empresa (o nome mais parecido); null se nenhum bate
export function melhorLugar(items: any[], negocio: string): any | null {
  const lista = (items || []).filter(ehLugar);
  let melhor: any = null, nota = 0;
  for (const x of lista) {
    const s = semelhancaNomes(negocio, x.title) + semelhancaNomes(negocio, x.title, "jaccard");
    if (s > nota) { nota = s; melhor = x; }
  }
  return nota >= 0.8 ? melhor : null;
}

export function inputMapsConcorrentes(p: { segmento: string; cidade: string; bairro?: string | null }) {
  return {
    languages: ["pt-BR"], searchStringsArray: [p.segmento], locationQueries: [localizacao(p.cidade, p.bairro)],
    maxCrawledPlacesPerSearch: 10, maxReviewsPerPlace: 0, maxPhotosPerPlace: 0, extractPlaceDetails: false, extractContactsFromWebsite: false,
    skipClosedPlaces: true, skipPlacesNotMatchingSearch: true, // sem lugares de outro ramo que o Google usa para completar a lista
  };
}

// Função que roda DENTRO da Apify em cada página do site (Cheerio Scraper).
const PAGE_FUNCTION = `async function pageFunction(context) {
  const { $, request, response, body } = context;
  const html = typeof body === 'string' ? body : (body ? body.toString() : $.html());
  const low = html.toLowerCase();
  const texto = $('body').text().replace(/\\s+/g, ' ').trim();
  const links = $('a[href]').map((i, a) => $(a).attr('href') || '').get();
  const tem = (re) => links.some((h) => re.test(h));
  const url = request.loadedUrl || request.url;
  return {
    url,
    status: response ? (response.statusCode || response.status || null) : null,
    https: url.startsWith('https://'),
    titulo: $('title').first().text().trim().slice(0, 200),
    descricao: ($('meta[name="description"]').attr('content') || '').trim().slice(0, 300),
    viewport: $('meta[name="viewport"]').length > 0,
    h1: $('h1').first().text().replace(/\\s+/g, ' ').trim().slice(0, 160),
    whatsapp: tem(/wa\\.me|api\\.whatsapp\\.com|web\\.whatsapp\\.com|whatsapp:\\/\\/|wa\\.link/i) || /wa\\.me\\/|api\\.whatsapp\\.com\\/send/i.test(low),
    telefone: tem(/^tel:/i),
    email: tem(/^mailto:/i),
    instagram: tem(/instagram\\.com/i),
    tiktok: tem(/tiktok\\.com/i),
    maps: tem(/google\\.[a-z.]+\\/maps|maps\\.app\\.goo\\.gl|goo\\.gl\\/maps/i) || /google\\.com\\/maps\\/embed|maps\\.google/i.test(low),
    agendamento: /agend|reserv|marcar hor|booksy|trinks|avec\\.|calendly|appbarber|doctoralia|simples ?agenda|book now/i.test(low),
    schema: /application\\/ld\\+json/i.test(low) && /localbusiness|hairsalon|beautysalon|dentist|veterinarycare|restaurant|medicalclinic|healthandbeautybusiness|store|organization/i.test(low),
    analytics: /googletagmanager|gtag\\(|google-analytics|fbq\\(|connect\\.facebook\\.net/i.test(low),
    imagens: $('img').length,
    imagensSemAlt: $('img:not([alt]), img[alt=""]').length,
    palavras: texto ? texto.split(' ').length : 0,
    precos: /r\\$\\s?\\d/i.test(texto),
    depoimentos: /depoimento|avalia[cç][aã]o|o que (nossos|os) clientes|clientes dizem|testemunho/i.test(low),
  };
}`;

export function inputSite(url: string) {
  const origem = new URL(url).origin;
  return {
    startUrls: [{ url }],
    pageFunction: PAGE_FUNCTION,
    linkSelector: "a[href]",
    globs: [{ glob: `${origem}/**` }],
    excludes: [{ glob: "**/*.{png,jpg,jpeg,gif,svg,webp,pdf,zip,mp4,mp3}" }, { glob: "**/wp-admin/**" }, { glob: "**/carrinho/**" }, { glob: "**/cart/**" }],
    maxPagesPerCrawl: 8,
    maxCrawlingDepth: 1,
    maxRequestRetries: 1,
    pageLoadTimeoutSecs: 30,
    ignoreSslErrors: true,
    proxyConfiguration: { useApifyProxy: true },
  };
}

// ---------------- normalização ----------------

const RE_CTA = /(link na bio|link da bio|clique|comente|coment[aá]rio|chama|chame|whats|direct|\bdm\b|agende|agendar|agendamento|reserve|reservar|marque|marcar|pe[cç]a|or[cç]amento|ligue|garanta|vagas?)/i;
const RE_PROVA = /(depoimento|resultado|antes e depois|cliente|case|avalia[cç][aã]o|feedback|transforma[cç][aã]o)/i;

function tipoPost(p: any): "reels" | "carrossel" | "foto" {
  if (p.type === "Video" || p.productType === "clips" || p.productType === "igtv") return "reels";
  if (p.type === "Sidecar") return "carrossel";
  return "foto";
}

export function normalizarInstagram(items: any[]) {
  const p = items?.[0];
  if (!p || p.error || p.errorDescription || !p.username) {
    return { encontrado: false, motivo: p?.error || p?.errorDescription || "perfil não encontrado" };
  }
  const posts: any[] = Array.isArray(p.latestPosts) ? p.latestPosts : [];
  const naoFixados = posts.filter((x) => !x.isPinned);
  const amostra = naoFixados.length ? naoFixados : posts;
  const datas = amostra.map((x) => diasDesde(x.timestamp)).filter((d): d is number => d !== null);
  const seguidores = Number(p.followersCount) || 0;
  const ult10 = [...amostra].sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0)).slice(0, 10);
  const interacoes = ult10.map((x) => (Number(x.likesCount) || 0) + (Number(x.commentsCount) || 0));
  const mediaInter = media(interacoes);
  const reels = amostra.filter((x) => tipoPost(x) === "reels");
  const carrosseis = amostra.filter((x) => tipoPost(x) === "carrossel");
  const fotos = amostra.filter((x) => tipoPost(x) === "foto");
  const viewsReels = reels.map((x) => Number(x.videoPlayCount || x.videoViewCount) || 0).filter((v) => v > 0);
  const diasReels = reels.map((x) => diasDesde(x.timestamp)).filter((d): d is number => d !== null);
  const legendas = amostra.map((x) => String(x.caption || ""));
  const ultimo = [...amostra].sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))[0];
  const ultimoReels = [...reels].sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))[0];
  const maisAlcance = [...reels].sort((a, b) => (Number(b.videoPlayCount || b.videoViewCount) || 0) - (Number(a.videoPlayCount || a.videoViewCount) || 0))[0];
  const link = p.externalUrl || (Array.isArray(p.externalUrls) && p.externalUrls[0]?.url) || null;
  return {
    encontrado: true,
    username: p.username,
    nome: p.fullName || null,
    bio: String(p.biography || "").slice(0, 400),
    seguidores,
    seguindo: Number(p.followsCount) || 0,
    posts_total: Number(p.postsCount) || 0,
    privado: !!p.private,
    verificado: !!p.verified,
    // o robô nem sempre marca isBusinessAccount; ter categoria de negócio já indica conta profissional
    conta_comercial: !!(p.isBusinessAccount || p.isProfessionalAccount || p.businessCategoryName || p.businessCategory),
    categoria: p.businessCategoryName || null,
    destaques: p.highlightReelCount ?? null,
    link_bio: link,
    link_titulo: (Array.isArray(p.externalUrls) && p.externalUrls[0]?.title) || null,
    link_tipo: link ? tipoDeLink(link) : null,
    // O robô devolve isPinned=false em todos os posts, mesmo com fixados no perfil.
    // Só confiamos quando ele marca algum como fixado; senão fica null (não verificável).
    fixados: posts.some((x) => x.isPinned) ? posts.filter((x) => x.isPinned).length : null,
    posts_analisados: amostra.length,
    posts_7d: datas.filter((d) => d <= 7).length,
    posts_30d: datas.filter((d) => d <= 30).length,
    ultimo_post_dias: datas.length ? Math.min(...datas) : null,
    ultimo_post_data: dataCurta(ultimo?.timestamp),
    reels: reels.length,
    carrosseis: carrosseis.length,
    fotos: fotos.length,
    ultimo_reels_dias: diasReels.length ? Math.min(...diasReels) : null,
    ultimo_reels_data: dataCurta(ultimoReels?.timestamp),
    media_views_reels: arred(media(viewsReels), 0),
    reels_mais_visto: maisAlcance ? { views: Number(maisAlcance.videoPlayCount || maisAlcance.videoViewCount) || 0, legenda: String(maisAlcance.caption || "").split("\n")[0].slice(0, 70) } : null,
    media_interacoes: arred(mediaInter, 1),
    posts_media_considerados: ult10.length,
    engajamento_pct: seguidores > 0 && mediaInter !== null ? arred((mediaInter / seguidores) * 100, 2) : null,
    max_comentarios: ult10.length ? Math.max(...ult10.map((x) => Number(x.commentsCount) || 0)) : 0,
    posts_sem_comentario: ult10.filter((x) => !(Number(x.commentsCount) > 0)).length,
    legenda_media: arred(media(legendas.map((l) => l.length)), 0),
    hashtags_media: arred(media(amostra.map((x) => (Array.isArray(x.hashtags) ? x.hashtags.length : 0))), 1),
    posts_com_cta: legendas.filter((l) => RE_CTA.test(l)).length,
    posts_com_prova: legendas.filter((l) => RE_PROVA.test(l)).length,
  };
}

// Lê o formato do apidojo/tiktok-profile-scraper (channel, views, uploadedAt) e também o do robô anterior (authorMeta, playCount)
export function normalizarTiktok(items: any[]) {
  const videos = (items || []).filter((x) => x && !x.errorCode && !x.error && !x.noResults && (x.channel || x.authorMeta));
  if (!videos.length) {
    const e = items?.[0];
    return { encontrado: false, motivo: e?.errorCode || e?.error || "perfil não encontrado" };
  }
  const c = videos[0].channel || {};
  const a = videos[0].authorMeta || {};
  const naoFixados = videos.filter((v) => !v.isPinned);
  const amostra = naoFixados.length ? naoFixados : videos;
  const quando = (v: any) => v.uploadedAtFormatted || (v.uploadedAt ? new Date(Number(v.uploadedAt) * 1000).toISOString() : null) || v.createTimeISO || v.createTime;
  const datas = amostra.map((v) => diasDesde(quando(v))).filter((d): d is number => d !== null);
  const views = amostra.map((v) => Number(v.views ?? v.playCount) || 0);
  return {
    encontrado: true,
    username: c.username || a.name || null,
    bio: String(c.bio ?? a.signature ?? "").slice(0, 300),
    link_bio: c.bioLink || a.bioLink?.link || (typeof a.bioLink === "string" ? a.bioLink : null),
    seguidores: Number(c.followers ?? a.fans) || 0,
    curtidas_total: Number(a.heart) || 0,
    total_videos: Number(c.videos ?? a.video) || 0,
    videos_analisados: amostra.length,
    videos_30d: datas.filter((d) => d <= 30).length,
    ultimo_video_dias: datas.length ? Math.min(...datas) : null,
    media_views: arred(media(views), 0),
    max_views: views.length ? Math.max(...views) : 0,
  };
}

// linhas de lugar (o vortex_data grava uma linha de diagnóstico, sem lugar, quando a busca não acha nada)
const ehLugar = (x: any) => x && x.title && !x.isDiagnostic && x.isPlace !== false && x.recordType !== "run-diagnostic";
// campos de cada avaliação: aceitamos os nomes dos dois robôs (vortex_data e o anterior)
// o vortex_data não documenta os nomes dentro de cada avaliação: além dos nomes conhecidos, procuramos pelo jeito do campo
const RESP_CHAVE = /owner|repl|respon|answer/i;
const paraData = (v: any): string | null => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return new Date(v < 1e12 ? v * 1000 : v).toISOString();   // epoch em segundos ou ms
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) && !isNaN(Date.parse(s)) ? s : null;
};
const dataAval = (r: any): string | null => {
  const conhecida = paraData(r?.publishedAtDate || r?.publishedAt || r?.date || r?.isoDate || r?.createdAt || r?.time);
  if (conhecida || !r || typeof r !== "object") return conhecida;
  for (const [k, v] of Object.entries(r)) if (/date|time|publish|created/i.test(k) && !RESP_CHAVE.test(k)) { const d = paraData(v); if (d) return d; }
  return null;
};
const notaAval = (r: any) => {
  const n = Number(r?.stars ?? r?.rating ?? r?.score ?? r?.reviewRating);
  if (n > 0) return n;
  for (const [k, v] of Object.entries(r || {})) if (/star|rating|score/i.test(k) && Number(v) > 0 && Number(v) <= 5) return Number(v);
  return 0;
};
const textoDe = (v: any): string => typeof v === "string" ? v : v && typeof v === "object" ? String(v.text ?? v.responseText ?? v.content ?? v.body ?? "") : "";
const respostaAval = (r: any): string => {
  const conhecida = String(r?.responseFromOwnerText || textoDe(r?.ownerResponse) || textoDe(r?.responseFromOwner) || textoDe(r?.response) || textoDe(r?.reply) || "").trim();
  if (conhecida || !r || typeof r !== "object") return conhecida;
  for (const [k, v] of Object.entries(r)) if (RESP_CHAVE.test(k) && !/date|time|url|id$/i.test(k)) { const t = textoDe(v).trim(); if (t) return t; }
  return "";
};
// nomes dos campos de uma avaliação (para conferir o formato do robô; sem o conteúdo)
const camposDe = (r: any) => r && typeof r === "object"
  ? Object.entries(r).map(([k, v]) => v && typeof v === "object" && !Array.isArray(v) ? `${k}{${Object.keys(v).join(",")}}` : k).join(",").slice(0, 400)
  : null;

export function normalizarMapsNegocio(items: any[], negocioInformado: string, viaLink: boolean) {
  const p = melhorLugar(items, negocioInformado) ?? (items || []).find(ehLugar);
  if (!p) return { encontrado: false };
  const reviews: any[] = Array.isArray(p.reviews) ? p.reviews : [];
  const dias = reviews.map((r) => diasDesde(dataAval(r))).filter((d): d is number => d !== null);
  const comResposta = reviews.filter((r) => respostaAval(r).length > 0).length;
  const temResposta = reviews.some((r) => r && typeof r === "object" && Object.keys(r).some((k) => RESP_CHAVE.test(k)));
  const negSemResp = reviews.filter((r) => notaAval(r) > 0 && notaAval(r) <= 3 && !respostaAval(r)).length;
  const ultima = [...reviews].sort((a, b) => Date.parse(dataAval(b) || 0) - Date.parse(dataAval(a) || 0))[0];
  const horario = (Array.isArray(p.openingHours) && p.openingHours.length > 0) || !!(p.openingHoursToday && p.openingHoursToday.hours);
  const sem = semelhancaNomes(negocioInformado, p.title);
  return {
    encontrado: true,
    confianca: viaLink ? "alta" : sem >= 0.5 ? "alta" : "baixa",
    titulo: p.title,
    categoria: p.categoryName || null,
    categorias: Array.isArray(p.categories) ? p.categories.slice(0, 8) : [],
    endereco: p.address || null,
    place_id: p.placeId || null,
    url: p.url || null,
    nota: p.totalScore ?? null,
    avaliacoes: Number(p.reviewsCount) || 0,
    site: p.website || null,
    telefone: p.phone || null,
    fotos: p.imagesCount ?? null,
    tem_horario: horario || (p.openingHours || p.openingHoursToday ? false : null),
    descricao: !!((p.description && String(p.description).trim()) || (p.editorialSummary && String(p.editorialSummary).trim())),
    // vortex_data: claimThisBusinessUrl só existe enquanto o perfil NÃO foi reivindicado; ownerName só quando foi
    reivindicado: p.claimThisBusinessUrl ? false : p.ownerName ? true : typeof p.claimThisBusiness === "boolean" ? !p.claimThisBusiness : null,
    fechado: !!(p.permanentlyClosed || p.temporarilyClosed),
    avaliacoes_analisadas: reviews.length,
    ultima_avaliacao_dias: dias.length ? Math.min(...dias) : null,
    ultima_avaliacao_data: dataCurta(dataAval(ultima)),
    avaliacoes_30d: dias.filter((d) => d <= 30).length,
    // o vortex_data não traz a resposta do dono em cada avaliação: sem esse campo não dá para dizer que "0% têm resposta"
    taxa_resposta_pct: reviews.length && temResposta ? Math.round((comResposta / reviews.length) * 100) : null,
    negativas_sem_resposta: temResposta ? negSemResp : null,
    campos_aval: camposDe(reviews[0]),
  };
}

export function normalizarConcorrentes(items: any[], self: { place_id?: string | null; titulo?: string | null }) {
  // sem anúncio patrocinado: a posição que importa é a orgânica
  const lista = (items || []).filter((x) => ehLugar(x) && !x.isAdvertisement).sort((a, b) => (Number(a.rank) || 99) - (Number(b.rank) || 99));
  let posicao: number | null = null;
  const conc: any[] = [];
  lista.forEach((x, i) => {
    const rank = i + 1; // posição orgânica (os anúncios já foram tirados da lista)
    const ehSelf = self.place_id && x.placeId ? x.placeId === self.place_id : !!self.titulo && semelhancaNomes(self.titulo, x.title, "jaccard") >= 0.8;
    if (ehSelf) { posicao = posicao ?? rank; return; }
    conc.push({ titulo: x.title, nota: x.totalScore ?? null, avaliacoes: Number(x.reviewsCount) || 0, tem_site: !!x.website, posicao: rank });
  });
  return { posicao_negocio: posicao, total_listados: lista.length, concorrentes: conc.slice(0, 5) };
}

export function normalizarSite(items: any[], ref: RunRef) {
  const paginas = (items || []).filter((x) => x && x.url);
  if (!paginas.length) return { tem_site: true, url: ref.url, origem: ref.origem, online: false };
  const raiz = (u: string) => { try { const x = new URL(u); return x.pathname === "/" || x.pathname === ""; } catch { return false; } };
  const home = paginas.find((x) => raiz(x.url)) || paginas[0];
  const algum = (k: string) => paginas.some((x) => !!x[k]);
  return {
    tem_site: true,
    url: home.url,
    host: hostDe(home.url),
    origem: ref.origem,
    online: home.status ? home.status < 400 : true,
    status_http: home.status,
    paginas: paginas.length,
    https: !!home.https,
    mobile: !!home.viewport,
    titulo: home.titulo || null,
    h1: home.h1 || null,
    whatsapp: algum("whatsapp"),
    telefone: algum("telefone"),
    agendamento: algum("agendamento"),
    instagram: algum("instagram"),
    tiktok: algum("tiktok"),
    mapa: algum("maps"),
    schema: algum("schema"),
    analytics: algum("analytics"),
    precos: algum("precos"),
    depoimentos: algum("depoimentos"),
    sem_titulo: paginas.filter((x) => !x.titulo).length,
    sem_descricao: paginas.filter((x) => !x.descricao).length,
    imagens_sem_alt: paginas.reduce((a, x) => a + (Number(x.imagensSemAlt) || 0), 0),
    palavras_home: Number(home.palavras) || 0,
  };
}
