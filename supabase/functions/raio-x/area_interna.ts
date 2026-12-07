// Área interna da equipe: login (Supabase Auth), sessão, senha, lista de diagnósticos e gestão da equipe.
// A página interna fala só com esta função; a função fala com o Auth. Toda rota (menos login, renovar,
// recuperar e iniciar) exige "Authorization: Bearer <token>" de alguém que está na tabela raio_x_equipe.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { nomeCurto, TRAVA_SEGUNDOS, validarAnotacao, visaoAnotacoes } from "./anotacoes.ts";
import { emailEquipe, limparBusca, linkAindaVale, linkDaPagina,mensagemFalhaLogin, motivoNaoRemover, rotuloStatus, sessaoDeLink, validarSenha, type Papel } from "./equipe.ts";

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
  // Sessão aberta por link de e-mail (convite ou nova senha) só passa com aceitaLink (rotas de criar a senha)
  // e só enquanto o link vale: ela não abre a lista nem os diagnósticos.
  async function membroDe(req: Request, { aceitaLink = false } = {}): Promise<Membro | null> {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token || token.split(".").length !== 3) return null;
    const amr = amrDe(token);
    if (sessaoDeLink(amr) && !aceitaLink) return null;
    const { data, error } = await db.auth.getUser(token);
    if (error || !data?.user) return null;
    if (sessaoDeLink(amr) && !linkAindaVale({ recuperacao_em: data.user.app_metadata?.recuperacao_em, invited_at: data.user.invited_at })) return null;
    const { data: m } = await db.from(EQUIPE).select("user_id,email,nome,papel").eq("user_id", data.user.id).maybeSingle();
    if (!m) return null;
    return { id: m.user_id, email: m.email, nome: m.nome, papel: m.papel, user: data.user, amr };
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
      if (!r.ok) {
        if (r.status === 429 || r.status >= 500) console.error("login: Auth respondeu", r.status);
        return ok(req, { erro: mensagemFalhaLogin(r.status) }, r.status === 429 ? 429 : r.status >= 500 ? 503 : 401);
      }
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
      // encerra a sessão no Auth; se o token de acesso já venceu, usa o de renovação para chegar à mesma sessão
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      const b = await corpo(req);
      const r = token ? await auth("logout?scope=local", {}, token).catch(() => ({ ok: false })) : { ok: false };
      if (!r.ok && typeof b.refresh_token === "string" && b.refresh_token) {
        const n = await auth("token?grant_type=refresh_token", { refresh_token: b.refresh_token }).catch(() => null);
        if (n?.ok && n.j?.access_token) await auth("logout?scope=local", {}, n.j.access_token).catch(() => null);
      }
      return ok(req, { ok: true });
    }

    if (acao === "eu" && req.method === "GET") {
      const m = await membroDe(req, { aceitaLink: true });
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
      const codigo = (data as any)?.properties?.hashed_token;
      if (error || !codigo) { console.error("recuperar", error); return resposta; }
      const link = linkDaPagina(d.paginaInterna, codigo, "senha");
      // a função guarda quando o link saiu: o link vale 1 hora, mesmo o Auth aceitando por mais tempo
      await db.auth.admin.updateUserById(m.user_id, { app_metadata: { recuperacao_em: new Date().toISOString() } });
      const e = emailEquipe("recuperacao", link, m.nome);
      await d.enviarEmail(email, e.assunto, e.html, e.texto);
      return resposta;
    }

    // a página troca o código do e-mail (depois do "#") por uma sessão de link, que só serve para criar a senha
    if (acao === "verificar" && req.method === "POST") {
      if (d.estourou(`verificar:${ip}`, 10, 60_000)) return d.muitas(req, "Muitas tentativas. Aguarde um minuto.");
      const b = await corpo(req);
      const tipo = b.tipo === "senha" ? "recovery" : b.tipo === "convite" ? "invite" : "";
      if (!tipo || typeof b.t !== "string" || !/^[0-9a-f]{20,128}$/i.test(b.t)) return ok(req, { erro: "Este link expirou. Peça um novo." }, 401);
      const r = await auth("verify", { type: tipo, token_hash: b.t });
      if (!r.ok || !r.j?.access_token) {
        console.error("verificar", tipo, r.status, r.j?.error_code || r.j?.code || "", r.j?.msg || r.j?.message || r.j?.error_description || "");
        return ok(req, { erro: "Este link expirou. Peça um novo." }, 401);
      }
      return ok(req, { access_token: r.j.access_token, tipo: b.tipo });
    }

    if (acao === "senha" && req.method === "POST") {
      // só a sessão do link (convite: 24 h; nova senha: 1 h desde o pedido, ver linkAindaVale) cria a senha.
      // O Auth marca as duas como "otp": o que diferencia é o pedido registrado por ?auth=recuperar.
      const m = await membroDe(req, { aceitaLink: true });
      if (!m) return ok(req, { erro: "Este link expirou. Peça um novo." }, 401);
      if (!sessaoDeLink(m.amr)) return ok(req, { erro: "Para trocar a senha, use o link enviado por e-mail." }, 403);
      const b = await corpo(req);
      const erro = validarSenha(b.senha);
      if (erro) return ok(req, { erro }, 400);
      const { error } = await db.auth.admin.updateUserById(m.id, { password: b.senha, app_metadata: { recuperacao_em: null } });
      if (error) { console.error("senha", error); return ok(req, { erro: "Não foi possível salvar a senha. Tente de novo." }, 400); }
      // senha nova derruba todas as outras sessões abertas dessa conta (quem pede nova senha pode ter perdido o acesso)
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      await auth("logout?scope=others", {}, token).catch(() => null);
      return ok(req, { ok: true });
    }

    return ok(req, { erro: "Rota não encontrada." }, 404);
  }

  // ---------------- ?lista: tabela de diagnósticos ----------------
  async function rotaLista(req: Request, u: URL): Promise<Response> {
    const m = await membroDe(req);
    if (!m) return ok(req, { erro: "Entre novamente." }, 401);
    const pagina = Math.max(1, Math.min(10_000, Math.floor(Number(u.searchParams.get("pagina")) || 1)));
    const busca = limparBusca(u.searchParams.get("q") || "");
    let q = db.from("raio_x_lista").select("id,created_at,negocio,segmento,cidade,score,temperatura,status,expirado", { count: "exact" });
    if (busca && "codigo" in busca) q = q.gte("id", `${busca.codigo}-0000-0000-0000-000000000000`).lte("id", `${busca.codigo}-ffff-ffff-ffff-ffffffffffff`);
    else if (busca) q = q.or(`negocio.ilike.*${busca.texto}*,nome.ilike.*${busca.texto}*,cidade.ilike.*${busca.texto}*`);
    const de = (pagina - 1) * POR_PAGINA;
    const { data, count, error } = await q.order("created_at", { ascending: false }).range(de, de + POR_PAGINA - 1);
    if (error) { console.error("lista", error); return ok(req, { erro: "Não foi possível carregar a lista." }, 500); }
    const itens = (data || []).map((r: any) => ({
      id: r.id, codigo: String(r.id).slice(0, 8).toUpperCase(), criado_em: r.created_at,
      negocio: r.negocio, segmento: r.segmento, cidade: r.cidade,
      nota: typeof r.score === "number" ? Math.round(r.score) / 10 : null,
      temperatura: r.temperatura ?? null, status: r.status, rotulo: rotuloStatus({ status: r.status, expirado: !!r.expirado }),
    }));
    return ok(req, { itens, total: count ?? itens.length, pagina, por_pagina: POR_PAGINA });
  }

  // ---------------- ?equipe ----------------
  async function convidar(email: string, nome: string, papel: Papel, por: string | null): Promise<{ erro?: string; status?: number }> {
    const { data: ja } = await db.from(EQUIPE).select("user_id").eq("email", email).maybeSingle();
    if (ja) return { erro: "Essa pessoa já faz parte da equipe.", status: 409 };
    const { data, error } = await db.auth.admin.generateLink({ type: "invite", email, options: { redirectTo: d.paginaInterna, data: { nome } } });
    const codigo = (data as any)?.properties?.hashed_token, id = (data as any)?.user?.id;
    if (error || !codigo || !id) { console.error("convidar", error); return { erro: "Não foi possível convidar esse e-mail.", status: 400 }; }
    const { error: e2 } = await db.from(EQUIPE).insert({ user_id: id, email, nome, papel, convidado_por: por });
    if (e2) { console.error("convidar equipe", e2); await db.auth.admin.deleteUser(id); return { erro: "Não foi possível convidar esse e-mail.", status: 400 }; }
    return await enviarConvite(email, nome, codigo);
  }
  async function enviarConvite(email: string, nome: string, codigo: string): Promise<{ erro?: string; status?: number }> {
    const e = emailEquipe("convite", linkDaPagina(d.paginaInterna, codigo, "convite"), nome);
    const enviou = await d.enviarEmail(email, e.assunto, e.html, e.texto);
    if (!enviou) return { erro: "A pessoa foi incluída, mas o e-mail do convite não saiu. Use \"Reenviar convite\".", status: 502 };
    return {};
  }

  async function rotaEquipe(req: Request, acao: string): Promise<Response> {
    const ip = d.ipDe(req) || "sem-ip";

    // primeira conta: só com a equipe vazia, e sempre para o e-mail configurado no servidor (nunca o do pedido)
    if (acao === "iniciar" && req.method === "POST") {
      if (d.estourou(`iniciar:${ip}`, 3, 60 * 60_000)) return d.muitas(req, "Muitas tentativas. Tente mais tarde.", 600);
      const { count } = await db.from(EQUIPE).select("user_id", { count: "exact", head: true });
      if ((count ?? 1) > 0 || !emailOk(d.emailPrimeiroAdmin)) return ok(req, { erro: "A equipe já foi criada." }, 409);
      const r = await convidar(normEmail(d.emailPrimeiroAdmin), "Administrador", "admin", null);
      return r.erro ? ok(req, { erro: r.erro }, r.status) : ok(req, { ok: true, mensagem: "Convite enviado para o e-mail da Maranata." });
    }

    const m = await membroDe(req);
    if (!m) return ok(req, { erro: "Entre novamente." }, 401);
    if (m.papel !== "admin") return ok(req, { erro: "Só administradores gerenciam a equipe." }, 403);

    if (acao === "" && req.method === "GET") {
      const { data: membros } = await db.from(EQUIPE).select("user_id,email,nome,papel,criado_em").order("criado_em");
      const { data: us } = await db.auth.admin.listUsers({ perPage: 1000 });
      const entrou = new Map((us?.users || []).map((x: any) => [x.id, !!x.last_sign_in_at]));
      return ok(req, { membros: (membros || []).map((x: any) => ({ ...x, pendente: !entrou.get(x.user_id), voce: x.user_id === m.id })) });
    }

    if (acao === "convidar" && req.method === "POST") {
      if (d.estourou(`convidar:${m.id}`, 20, 60 * 60_000)) return d.muitas(req, "Muitos convites seguidos. Tente mais tarde.", 600);
      const b = await corpo(req);
      const nome = String(b.nome ?? "").trim().slice(0, 80);
      const papel: Papel = b.papel === "admin" ? "admin" : "membro";
      if (!emailOk(b.email)) return ok(req, { erro: "Informe um e-mail válido." }, 400);
      if (!nome) return ok(req, { erro: "Informe o nome da pessoa." }, 400);
      const r = await convidar(normEmail(b.email), nome, papel, m.id);
      return r.erro ? ok(req, { erro: r.erro }, r.status) : ok(req, { ok: true });
    }

    // novo convite para quem ainda não entrou (o anterior deixa de valer)
    if (acao === "reenviar" && req.method === "POST") {
      if (d.estourou(`convidar:${m.id}`, 20, 60 * 60_000)) return d.muitas(req, "Muitos convites seguidos. Tente mais tarde.", 600);
      const b = await corpo(req);
      const { data: alvo } = await db.from(EQUIPE).select("user_id,email,nome").eq("user_id", String(b.user_id || "")).maybeSingle();
      if (!alvo) return ok(req, { erro: "Pessoa não encontrada." }, 404);
      const { data: u } = await db.auth.admin.getUserById(alvo.user_id);
      if (u?.user?.last_sign_in_at) return ok(req, { erro: "Essa pessoa já entrou. Se esqueceu a senha, ela pode usar \"Esqueci minha senha\"." }, 409);
      const { data, error } = await db.auth.admin.generateLink({ type: "invite", email: alvo.email, options: { redirectTo: d.paginaInterna, data: { nome: alvo.nome } } });
      const codigo = (data as any)?.properties?.hashed_token;
      if (error || !codigo) { console.error("reenviar", error); return ok(req, { erro: "Não foi possível gerar um novo convite." }, 400); }
      const r = await enviarConvite(alvo.email, alvo.nome, codigo);
      return r.erro ? ok(req, { erro: r.erro }, r.status) : ok(req, { ok: true });
    }

    if (acao === "remover" && req.method === "POST") {
      const b = await corpo(req);
      const { data: alvo } = await db.from(EQUIPE).select("user_id,papel").eq("user_id", String(b.user_id || "")).maybeSingle();
      if (!alvo) return ok(req, { erro: "Pessoa não encontrada." }, 404);
      const { data: admins } = await db.from(EQUIPE).select("user_id").eq("papel", "admin");
      const motivo = motivoNaoRemover(alvo.user_id, m.id, (admins || []).map((x: any) => x.user_id), alvo.papel);
      if (motivo) return ok(req, { erro: motivo }, 400);
      await db.from(EQUIPE).delete().eq("user_id", alvo.user_id);
      const { error } = await db.auth.admin.deleteUser(alvo.user_id);
      if (error) console.error("remover", error);
      return ok(req, { ok: true });
    }

    return ok(req, { erro: "Rota não encontrada." }, 404);
  }

  // ---------------- ?anotacoes=<id do diagnóstico>: anotações do guia SPIN ----------------
  // GET: o texto de cada caixa e quem está escrevendo agora. POST {campo, acao: editar|salvar|soltar, texto}.
  // A página consulta a cada 2 s enquanto o guia está aberto: o limite é por pessoa e folgado.
  async function rotaAnotacoes(req: Request, id: string): Promise<Response> {
    const m = await membroDe(req);
    if (!m) return ok(req, { erro: "Entre novamente." }, 401);
    if (d.estourou(`anot:${m.id}`, 300, 60_000)) return d.muitas(req, "Muitas alterações seguidas. Aguarde um minuto.");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return ok(req, { erro: "Diagnóstico inválido." }, 400);
    const diag = id.toLowerCase();
    if (req.method === "GET") {
      const { data, error } = await db.from("raio_x_anotacoes").select("campo,texto,salvo_por,salvo_em,editando_por,editando_nome,editando_ate").eq("diagnostico_id", diag);
      if (error) { console.error("anotacoes ler:", error.message); return ok(req, { erro: "Não foi possível ler as anotações." }, 500); }
      return ok(req, { campos: visaoAnotacoes(data || [], m.id) });
    }
    if (req.method !== "POST") return ok(req, { erro: "Rota não encontrada." }, 404);
    const v = validarAnotacao(await corpo(req));
    if ("erro" in v) return ok(req, { erro: v.erro }, 400);
    const { data, error } = await db.rpc("raio_x_anotar", { p_diag: diag, p_campo: v.campo, p_user: m.id, p_nome: nomeCurto(m), p_acao: v.acao, p_texto: v.texto, p_segundos: TRAVA_SEGUNDOS });
    if (error) {
      // diagnóstico que não existe (chave estrangeira) ou já foi apagado
      if (error.code === "23503") return ok(req, { erro: "Diagnóstico não encontrado." }, 404);
      console.error("anotacoes gravar:", error.message);
      return ok(req, { erro: "Não foi possível salvar a anotação." }, 500);
    }
    const r = Array.isArray(data) ? data[0] : data;
    if (!r?.ok) return ok(req, { erro: `${r?.editando || "Outra pessoa"} está escrevendo aqui.`, editando: r?.editando || null, texto: r?.texto ?? "" }, 409);
    return ok(req, { ok: true, texto: r.texto, salvo_por: r.salvo_por, salvo_em: r.salvo_em });
  }

  // devolve a resposta se a rota é da área interna; null se não é
  async function rotear(req: Request, u: URL): Promise<Response | null> {
    const ip = d.ipDe(req) || "sem-ip";
    if (u.searchParams.has("auth")) return await rotaAuth(req, u.searchParams.get("auth") || "");
    if (u.searchParams.has("anotacoes")) return await rotaAnotacoes(req, (u.searchParams.get("anotacoes") || "").trim());
    if (u.searchParams.has("lista") || u.searchParams.has("equipe")) {
      if (d.estourou(`area:${ip}`, 120, 60_000)) return d.muitas(req, "Muitas consultas seguidas. Aguarde um minuto.");
      if (u.searchParams.has("lista") && req.method === "GET") return await rotaLista(req, u);
      if (u.searchParams.has("equipe")) return await rotaEquipe(req, u.searchParams.get("equipe") || "");
    }
    return null;
  }

  return { membroDe, rotear };
}
