import { assert, assertEquals } from "jsr:@std/assert@1";
import { emailEquipe, limparBusca, linkAindaVale, linkDaPagina,mensagemFalhaLogin, motivoNaoRemover, rotuloStatus, sessaoDeLink, validarSenha } from "./equipe.ts";

Deno.test("linkDaPagina: o e-mail leva para a nossa página com o código no #, não para o Supabase", () => {
  const l = linkDaPagina("https://diagnostico.maranatamarketing.com/interno", "abc123def", "convite");
  assertEquals(l, "https://diagnostico.maranatamarketing.com/interno#t=abc123def&tipo=convite");
  assert(!l.includes("/auth/v1/"));
  assertEquals(linkDaPagina("https://x/interno", "a b", "senha"), "https://x/interno#t=a%20b&tipo=senha");
});

Deno.test("sessaoDeLink:sessão aberta por link de e-mail (e não por senha)", () => {
  assertEquals(sessaoDeLink(["otp"]), true);
  assertEquals(sessaoDeLink(["recovery"]), true);
  assertEquals(sessaoDeLink(["invite"]), true);
  assertEquals(sessaoDeLink(["password"]), false);
  assertEquals(sessaoDeLink(["password", "otp"]), false);
  assertEquals(sessaoDeLink([]), false);
});

Deno.test("linkAindaVale: nova senha 1 h desde o pedido; convite 24 h desde o convite; sem nenhum dos dois, não vale", () => {
  const agora = Date.parse("2026-12-07T12:00:00Z");
  assertEquals(linkAindaVale({ recuperacao_em: "2026-12-07T11:30:00Z" }, agora), true);
  assertEquals(linkAindaVale({ recuperacao_em: "2026-12-07T10:30:00Z" }, agora), false);
  assertEquals(linkAindaVale({ invited_at: "2026-12-06T20:00:00Z" }, agora), true);
  assertEquals(linkAindaVale({ invited_at: "2026-12-05T20:00:00Z" }, agora), false);
  assertEquals(linkAindaVale({}, agora), false);
  // havendo pedido de nova senha, vale a regra de 1 h mesmo que o convite seja recente
  assertEquals(linkAindaVale({ recuperacao_em: "2026-12-07T09:00:00Z", invited_at: "2026-12-07T08:00:00Z" }, agora), false);
});

Deno.test("mensagemFalhaLogin: limite ou falha do Auth não vira 'senha incorreta'", () => {
  assertEquals(mensagemFalhaLogin(400), "E-mail ou senha incorretos.");
  assertEquals(mensagemFalhaLogin(401), "E-mail ou senha incorretos.");
  assert(/aguarde/i.test(mensagemFalhaLogin(429)));
  assert(/instantes|tente/i.test(mensagemFalhaLogin(503)));
});

Deno.test("validarSenha: mínimo de 10 caracteres e sem espaço nas pontas", () => {
  assert(validarSenha("123456789") !== null);
  assertEquals(validarSenha("abcdefghij"), null);
  assert(validarSenha(" abcdefghij") !== null);
  assert(validarSenha("abcdefghij ") !== null);
});

Deno.test("rotuloStatus: os quatro estados da tabela", () => {
  assertEquals(rotuloStatus({ status: "done", expirado: false }), "Pronto");
  assertEquals(rotuloStatus({ status: "done", expirado: true }), "Dados expirados");
  assertEquals(rotuloStatus({ status: "erro", expirado: false }), "Falhou");
  assertEquals(rotuloStatus({ status: "scraping", expirado: false }), "Processando");
  assertEquals(rotuloStatus({ status: "pending", expirado: false }), "Processando");
});

Deno.test("limparBusca: código, texto limpo ou nada", () => {
  assertEquals(limparBusca("ef36ed5d"), { codigo: "ef36ed5d" });
  assertEquals(limparBusca("EF36ED5D"), { codigo: "ef36ed5d" });
  assertEquals(limparBusca("  Karol, (teste)* % "), { texto: "Karol teste" });
  assertEquals(limparBusca("   "), null);
  assertEquals(limparBusca("ação São João"), { texto: "ação São João" });
  const longo = limparBusca("a".repeat(200));
  assert(longo && "texto" in longo && longo.texto.length === 60);
});

Deno.test("motivoNaoRemover: nem a si mesmo, nem o último admin", () => {
  assert(motivoNaoRemover("a", "a", ["a", "b"], "admin") !== null);
  assert(motivoNaoRemover("b", "a", ["b"], "admin") !== null);
  assertEquals(motivoNaoRemover("c", "a", ["a"], "membro"), null);
  assertEquals(motivoNaoRemover("b", "a", ["a", "b"], "admin"), null);
});

Deno.test("emailEquipe: link e nome no e-mail, com o nome escapado", () => {
  const e = emailEquipe("convite", "https://x/y", "Ana");
  assert(e.html.includes("https://x/y"));
  assert(e.html.includes("Ana"));
  assert(e.texto.includes("https://x/y"));
  assert(emailEquipe("recuperacao", "https://x/y", "<b>").html.includes("&lt;b&gt;"));
  assert(!emailEquipe("recuperacao", "https://x/y", "<b>").html.includes("<b>"));
});
