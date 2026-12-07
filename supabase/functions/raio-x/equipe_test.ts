import { assert, assertEquals } from "jsr:@std/assert@1";
import { emailEquipe, limparBusca, motivoNaoRemover, rotuloStatus, validarSenha } from "./equipe.ts";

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
