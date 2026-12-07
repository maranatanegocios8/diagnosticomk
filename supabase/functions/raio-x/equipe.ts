// Regras da área interna com login (equipe da Maranata). Funções puras: testadas em equipe_test.ts.

export type Papel = "admin" | "membro";
export type Rotulo = "Pronto" | "Processando" | "Falhou" | "Dados expirados";

export const SENHA_MIN = 10;

// mensagem de erro, ou null se a senha serve
export function validarSenha(s: string): string | null {
  if (typeof s !== "string" || s.length < SENHA_MIN) return `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`;
  if (s !== s.trim()) return "A senha não pode começar nem terminar com espaço.";
  if (s.length > 72) return "A senha pode ter no máximo 72 caracteres.";
  return null;
}

// link do e-mail de convite ou de nova senha: leva para a nossa página com o código depois do "#".
// O "#" não vai para servidor nenhum e a troca do código só acontece quando a página roda no navegador:
// antivírus e pré-visualização de e-mail que "clicam" no link não gastam o convite.
export function linkDaPagina(pagina: string, codigo: string, tipo: "convite" | "senha"): string {
  return `${pagina}#t=${encodeURIComponent(codigo)}&tipo=${tipo}`;
}

// sessão aberta por um link de e-mail (convite ou nova senha), e não pela senha: só serve para criar a senha
const METODOS_LINK = ["otp", "recovery", "invite", "magiclink"];
export function sessaoDeLink(amr: string[]): boolean {
  return amr.length > 0 && amr.every((m) => METODOS_LINK.includes(m));
}

// o link ainda vale? Nova senha: 1 h desde o pedido feito pela área interna. Convite: 24 h desde o convite.
// Sem nenhum dos dois (ex.: e-mail de recuperação pedido direto ao Supabase), não vale.
export function linkAindaVale(u: { recuperacao_em?: string | null; invited_at?: string | null }, agora = Date.now()): boolean {
  if (u.recuperacao_em) { const t = Date.parse(u.recuperacao_em); return !!t && agora - t <= 60 * 60_000; }
  if (u.invited_at) { const t = Date.parse(u.invited_at); return !!t && agora - t <= 24 * 60 * 60_000; }
  return false;
}

// resposta do Auth ao login -> o que a pessoa lê (limite do Auth ou falha dele não é "senha incorreta")
export function mensagemFalhaLogin(status: number): string {
  if (status === 429) return "Muitas tentativas de login no sistema. Aguarde alguns minutos e tente de novo.";
  if (status >= 500) return "O login está indisponível agora. Tente de novo em instantes.";
  return "E-mail ou senha incorretos.";
}

// status do banco -> o que a equipe lê na tabela
export function rotuloStatus(r: { status: string; expirado: boolean }): Rotulo {
  if (r.status === "done") return r.expirado ? "Dados expirados" : "Pronto";
  if (r.status === "erro" || r.status === "error" || r.status === "falhou") return "Falhou";
  return "Processando";
}

// a busca vira um código (8 caracteres hex) ou um texto só com letras, números, espaço e @ . - _
// (vírgula, parênteses, asterisco e % mudariam o filtro do banco: saem)
export function limparBusca(q: string): { codigo: string } | { texto: string } | null {
  const bruto = String(q ?? "").trim();
  if (/^[0-9a-f]{8}$/i.test(bruto)) return { codigo: bruto.toLowerCase() };
  const texto = bruto.replace(/[^\p{L}\p{N} @._-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return texto ? { texto } : null;
}

// mensagem do motivo, ou null se pode remover
export function motivoNaoRemover(alvoId: string, meuId: string, admins: string[], papelAlvo: string): string | null {
  if (alvoId === meuId) return "Você não pode remover a si mesmo.";
  if (papelAlvo === "admin" && admins.filter((a) => a !== alvoId).length === 0) return "Não dá para remover o último administrador.";
  return null;
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// e-mail de convite ou de nova senha, no visual dos e-mails do relatório (logo anexada como cid:logo-maranata)
export function emailEquipe(tipo: "convite" | "recuperacao", link: string, nome: string): { assunto: string; html: string; texto: string } {
  const SANS = "Arial,Helvetica,sans-serif";
  const primeiro = String(nome || "").trim().split(/\s+/)[0] || "Olá";
  const convite = tipo === "convite";
  const assunto = convite ? "Seu acesso à área interna do Diagnóstico MK" : "Defina uma nova senha: área interna do Diagnóstico MK";
  const titulo = convite ? `${primeiro}, você foi convidado para a área interna` : `${primeiro}, vamos definir uma nova senha`;
  const corpo = convite
    ? "Na área interna você vê todos os diagnósticos e o plano de ação completo de cada um. Crie a sua senha para entrar."
    : "Recebemos um pedido para trocar a senha da sua conta na área interna. Se não foi você, ignore este e-mail: a senha atual continua valendo.";
  const rotulo = convite ? "Criar minha senha" : "Definir nova senha";
  const validade = convite ? "O link vale por 24 horas." : "O link vale por 1 hora.";
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:#EFEAFB">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EFEAFB" style="background:#EFEAFB"><tr><td align="center" style="padding:24px 12px">
 <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
  <tr><td bgcolor="#14102B" style="background:#14102B;border-radius:18px 18px 0 0;padding:26px 28px 22px;font-family:${SANS}">
    <img src="cid:logo-maranata" alt="Maranata Marketing" width="161" height="40" style="display:block;width:161px;height:40px;border:0;margin:0 0 16px">
    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C9B8FF">Diagnóstico MK · Área interna</div>
    <div style="font-size:24px;line-height:1.25;font-weight:bold;color:#FFFFFF;margin-top:8px">${esc(titulo)}</div>
  </td></tr>
  <tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:26px 28px;font-family:${SANS};color:#17132B;font-size:15px;line-height:1.55">
    <p style="margin:0 0 20px">${esc(corpo)}</p>
    <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td bgcolor="#6D3AED" style="background:#6D3AED;border-radius:12px">
      <a href="${esc(link)}" target="_blank" style="display:inline-block;padding:15px 28px;font-family:${SANS};font-size:16px;font-weight:bold;color:#FFFFFF;text-decoration:none">${rotulo}</a></td></tr></table>
    <p style="margin:18px 0 0;font-size:12px;color:#6B6880;text-align:center">${validade} Se o botão não abrir, copie este endereço no navegador:<br><span style="word-break:break-all">${esc(link)}</span></p>
  </td></tr>
  <tr><td bgcolor="#14102B" style="background:#14102B;border-radius:0 0 18px 18px;padding:18px 28px;font-family:${SANS};text-align:center">
    <div style="font-size:12px;color:#8E86B5">Uso interno da Maranata Marketing. Não encaminhe este e-mail.</div>
  </td></tr>
 </table>
</td></tr></table></body></html>`;
  const texto = [titulo + ".", corpo, `${rotulo}: ${link}`, validade, "Uso interno da Maranata Marketing. Não encaminhe este e-mail."].join("\n\n");
  return { assunto, html, texto };
}
