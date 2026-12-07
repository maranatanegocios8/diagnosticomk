import { assert, assertEquals } from "jsr:@std/assert@1";
import { CAMPOS_ANOTACAO, nomeCurto, validarAnotacao, visaoAnotacoes } from "./anotacoes.ts";
import { montarGuiaSpin } from "./spin.ts";

Deno.test("validarAnotacao: só campos do guia, ações conhecidas e texto até 5000", () => {
  assertEquals(validarAnotacao({ campo: "valor_medio", acao: "salvar", texto: "R$ 180" }), { campo: "valor_medio", acao: "salvar", texto: "R$ 180" });
  assertEquals(validarAnotacao({ campo: "observacoes", acao: "editar" }), { campo: "observacoes", acao: "editar", texto: "" });
  assert("erro" in validarAnotacao({ campo: "constructor", acao: "salvar", texto: "x" }));
  assert("erro" in validarAnotacao({ campo: "dor", acao: "apagar" }));
  assert("erro" in validarAnotacao({ campo: "dor", acao: "salvar", texto: 5 }));
  assert("erro" in validarAnotacao({ campo: "dor", acao: "salvar", texto: "a".repeat(5001) }));
  assert("erro" in validarAnotacao(null));
});

Deno.test("visaoAnotacoes: texto salvo e quem está escrevendo (outra pessoa, trava ainda valendo)", () => {
  const agora = Date.parse("2026-12-08T12:00:00Z");
  const v = visaoAnotacoes([
    { campo: "dor", texto: "falta de paciente", salvo_por: "Tharis", salvo_em: "2026-12-08T11:59:00Z", editando_por: "u-tharis", editando_nome: "Tharis", editando_ate: "2026-12-08T12:00:10Z" },
    { campo: "origem", texto: "indicação", salvo_por: "Gabriel", salvo_em: "2026-12-08T11:58:00Z", editando_por: "u-gabriel", editando_nome: "Gabriel", editando_ate: "2026-12-08T12:00:10Z" },
    { campo: "proximo", texto: "", salvo_por: null, salvo_em: null, editando_por: "u-tharis", editando_nome: "Tharis", editando_ate: "2026-12-08T11:59:00Z" },
  ], "u-gabriel", agora);
  assertEquals(v.dor, { texto: "falta de paciente", salvo_por: "Tharis", salvo_em: "2026-12-08T11:59:00Z", editando: "Tharis" });
  assertEquals(v.origem.editando, null, "a minha própria trava não me bloqueia");
  assertEquals(v.proximo.editando, null, "trava vencida não bloqueia");
  assert(!("constructor" in v) || typeof v.constructor !== "object");
});

Deno.test("nomeCurto: primeiro nome, ou o começo do e-mail", () => {
  assertEquals(nomeCurto({ nome: "Tharis Souza", email: "t@x.com" }), "Tharis");
  assertEquals(nomeCurto({ nome: "", email: "gabriel@x.com" }), "gabriel");
});

Deno.test("guia SPIN: anotações têm id estável e campo de observações", () => {
  const g = montarGuiaSpin({ empresa: { negocio: "X", segmento: "Barbearia", cidade: "Recife" }, lead: { nome: "" }, respostas: {}, auditoria: { nota: 5, revelacoes: [], etica: null, plano_interno: { areas: [] } }, dados: {} });
  assert(g.anotacoes.length >= 6);
  for (const a of g.anotacoes) assert((CAMPOS_ANOTACAO as readonly string[]).includes(a.id), a.id);
  assert(CAMPOS_ANOTACAO.includes("observacoes"));
  assert(!g.anotacoes.some((a) => a.id === "observacoes"), "observações é um campo à parte, abaixo da tabela");
});
