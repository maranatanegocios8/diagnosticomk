// Área interna da equipe: login (Supabase Auth), sessão, senha, lista de diagnósticos e gestão da equipe.
// A página interna fala só com esta função; a função fala com o Auth. Toda rota (menos login, renovar,
// recuperar e iniciar) exige "Authorization: Bearer <token>" de alguém que está na tabela raio_x_equipe.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { emailEquipe, limparBusca, motivoNaoRemover, rotuloStatus, validarSenha, type Papel } from "./equipe.ts";

export type Membro = { id: string; email: string; nome: string; papel: Papel; user: any; amr: string[] };

type Deps = {
  db: SupabaseClient;
  json: (req: Request, body: unknown, status?: number) => Response;
  estourou: (chave: string, max: number, janelaMs: number) => boolean;
  muitas: (req: Request, erro: string, segundos?: number) => Response;
  ipDe: (req: Request) => string | null;
  enviarEmail: (para: string, assunto: string, html: string, texto: string) => Promise<boolean>;
  supabaseUrl: string;
  anonKey: string;
  paginaInterna: string;     // destino dos links de convite e de nova senha
  emailPrimeiroAdmin: string; // usado só por ?equipe=iniciar, com a equipe vazia
};

const EQUIPE = "raio_x_equipe";
const RECUPERACAO_MS = 60 * 60_000;   // o link de nova senha vale 1 hora (o de convite, 24 h, pela config do Auth)
const POR_PAGINA = 50;
const ERRO_LOGIN = "E-mail ou senha incorretos.";

const emailOk = (s: unknown) => typeof s === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim()) && s.length <= 200;
const normEmail = (s: string) => s.trim().toLowerCase();

// lê o "amr" (como a sessão foi aberta: password, invite, recovery…) do token já validado pelo Auth
function amrDe(token: string): string[] {
  try {
    const p = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return Array.isArray(p.amr) ? p.amr.map((x: any) => String(x?.method || x)) : [];
  } catch { return []; }
}

export function criarAreaInterna(d: Deps) {
  const { db, json } = d;
  const semCache = (r: Response) => {
    for (const [k, v] of Object.entries({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" })) r.headers.set(k, v);
    return r;
  };
  const ok = (req: Request, body: unknown, status = 200) => semCache(json(req, body, status));

  async function corpo(req: Request): Promise<any> {
    try { return await req.json(); } catch { return {}; }
  }

  // quem está chamando: token válido no Auth + linha na tabela da equipe. Senão, null.
  async function membroDe(req: Request): Promise<Membro | null> {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token || token.split(".").length !== 3) return null;
    const { data, error } = await db.auth.getUser(token);
    if (error || !data?.user) return null;
    const { data: m } = await db.from(EQUIPE).select("user_id,email,nome,papel").eq("user_id", data.user.id).maybeSingle();
    if (!m) return null;
    return { id: m.user_id, email: m.email, nome: m.nome, papel: m.papel, user: data.user, amr: amrDe(token) };
  }

  const usuario = (m: { email: string; nome: string; papel: string }) => ({ email: m.email, nome: m.nome, papel: m.papel });

  // chamada ao Auth do Supabase (REST), com a chave pública do projeto
  async function auth(caminho: string, body: unknown, token?: string) {
    const r = await fetch(`${d.supabaseUrl}/auth/v1/${caminho}`, {
      method: "POST",
      headers: { apikey: d.anonKey, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body ?? {}),
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, j };
  }

  // sessão que a página guarda: só o necessário
  async function sessao(req: Request, j: any) {
    const { data: m } = await db.from(EQUIPE).select("email,nome,papel").eq("user_id", j?.user?.id || "").maybeSingle();
    if (!m) {
      // conta do Auth fora da equipe: encerra a sessão aberta e responde como senha errada
      if (j?.access_token) await auth("logout?scope=global", {}, j.access_token).catch(() => null);
      return null;
    }
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, usuario: usuario(m) };
  }

  // ---------------- ?auth= ----------------
  async function rotaAuth(req: Request, acao: string): Promise<Response> {
    const ip = d.ipDe(req) || "sem-ip";

    if (acao === "login" && req.method === "POST") {
      const b = await corpo(req);
      if (!emailOk(b.email) || typeof b.senha !== "string" || !b.senha) return ok(req, { erro: ERRO_LOGIN }, 401);
      const email = normEmail(b.email);
      if (d.estourou(`login:${ip}`, 5, 60_000)) return d.muitas(req, "Muitas tentativas. Aguarde um minuto.");
      if (d.estourou(`login-email:${email}`, 20, 60 * 60_000)) return d.muitas(req, "Muitas tentativas com este e-mail. Tente de novo mais tarde.", 600);
      const r = await auth("token?grant_type=password", { email, password: b.senha });
      if (!r.ok) return ok(req, { erro: ERRO_LOGIN }, 401);
      const s = await sessao(req, r.j);
      return s ? ok(req, s) : ok(req, { erro: ERRO_LOGIN }, 401);
    }

    if (acao === "renovar" && req.method === "POST") {
      const b = await corpo(req);
      if (typeof b.refresh_token !== "string" || !b.refresh_token) return ok(req, { erro: "Entre novamente." }, 401);
      if (d.estourou(`renovar:${ip}`, 30, 60_000)) return d.muitas(req, "Muitas tentativas. Aguarde um minuto.");
      const r = await auth("token?grant_type=refresh_token", { refresh_token: b.refresh_token });
      if (!r.ok) return ok(req, { erro: "Entre novamente." }, 401);
      const s = await sessao(req, r.j);
      return s ? ok(req, s) : ok(req, { erro: "Entre novamente." }, 401);
    }

    if (acao === "sair" && req.method === "POST") {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (token) await auth("logout?scope=local", {}, token).catch(() => null);
      return ok(req, { ok: true });
    }

    if (acao === "eu" && req.method === "GET") {
      const m = await membroDe(req);
      return m ? ok(req, { usuario: usuario(m) }) : ok(req, { erro: "Entre novamente." }, 401);
    }

    if (acao === "recuperar" && req.method === "POST") {
      const b = await corpo(req);
      const resposta = ok(req, { ok: true, mensagem: "Se o e-mail for da equipe, enviamos o link para definir uma nova senha." });
      if (!emailOk(b.email)) return resposta;
      const email = normEmail(b.email);
      if (d.estourou(`recuperar:${ip}`, 10, 60 * 60_000) || d.estourou(`recuperar-email:${email}`, 3, 60 * 60_000)) return resposta;
      const { data: m } = await db.from(EQUIPE).select("user_id,nome").eq("email", email).maybeSingle();
      if (!m) return resposta;
      const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo: d.paginaInterna } });
      const link = (data as any)?.properties?.action_link;
      if (error || !link) { console.error("recuperar", error); return resposta; }
      // a função guarda quando o link saiu: o link vale 1 hora, mesmo o Auth aceitando por mais tempo
      await db.auth.admin.updateUserById(m.user_id, { app_metadata: { recuperacao_em: new Date().toISOString() } });
      const e = emailEquipe("recuperacao", link, m.nome);
      await d.enviarEmail(email, e.assunto, e.html, e.texto);
      return resposta;
    }

    if (acao === "senha" && req.method === "POST") {
      const m = await membroDe(req);
      if (!m) return ok(req, { erro: "Este link expirou. Peça um novo." }, 401);
      const porLink = m.amr.some((x) => ["recovery", "invite", "otp", "magiclink"].includes(x));
      if (!porLink) return ok(req, { erro: "Para trocar a senha, use o link enviado por e-mail." }, 403);
      if (m.amr.includes("recovery")) {
        const em = Date.parse(m.user?.app_metadata?.recuperacao_em || "");
        if (!em || Date.now() - em > RECUPERACAO_MS) return ok(req, { erro: "Este link expirou. Peça um novo." }, 401);
      }
      const b = await corpo(req);
      const erro = validarSenha(b.senha);
      if (erro) return ok(req, { erro }, 400);
      const { error } = await db.auth.admin.updateUserById(m.id, { password: b.senha, app_metadata: { recuperacao_em: null } });
      if (error) { console.error("senha", error); return ok(req, { erro: "Não foi possível salvar a senha. Tente de novo." }, 400); }
      return ok(req, { ok: true });
    }

    return ok(req, { erro: "Rota não encontrada." }, 404);
  }

  // devolve a resposta se a rota é da área interna; null se não é
  async function rotear(req: Request, u: URL): Promise<Response | null> {
    if (u.searchParams.has("auth")) return await rotaAuth(req, u.searchParams.get("auth") || "");
    return null;
  }

  return { membroDe, rotear, POR_PAGINA, rotuloStatus, limparBusca, motivoNaoRemover };
}
