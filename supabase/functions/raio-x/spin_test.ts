import { assert, assertEquals } from "jsr:@std/assert@1";
import { type EntradaSpin, montarGuiaSpin } from "./spin.ts";

const cheio = (): EntradaSpin => ({
  empresa: { negocio: "Consultório Ana Lima", segmento: "Psicólogo", cidade: "Fortaleza" },
  lead: { nome: "Ana Lima" },
  respostas: { origem_clientes: "indicacao", investimento: "nada", disposto_investir: "depende", tempo_resposta: "demora", objetivo: "clientes", faturamento: "10_30k", desafio: "agenda vazia às segundas" },
  auditoria: {
    nota: 4.2, rotulo: "Atenção",
    revelacoes: [
      { valor: "0 de 3", rotulo: "IAs recomendam você", texto: "Quando alguém pede psicólogo em Fortaleza, as respostas citam outros, mas não você." },
      { valor: "8×", rotulo: "mais avaliações que você", texto: "Clínica X, que aparece em 1º no Maps, tem 96 avaliações. Você tem 12." },
    ],
    etica: { profissao: "Psicologia", conselho: "CFP", quem: "paciente", norma: "Código de Ética", obrigatorio: "nome e CRP", depoimentos: "vedado", antes_depois: "vedado", preco: "vedado", chamadas: "informativa" },
    plano_interno: { areas: [
      { grupo: "site", nome: "Site", nota: 2, rotulo: "Ruim", encontrei: "Não encontramos site próprio." },
      { grupo: "google", nome: "Avaliações", nota: 5, rotulo: "Atenção", encontrei: "12 avaliações, nota 4,9." },
      { grupo: "instagram", nome: "Frequência", nota: 8, rotulo: "Bom", encontrei: "10 posts em 30 dias." },
    ] },
  },
  dados: {
    google: { encontrado: true, nota: 4.9, avaliacoes: 12 },
    instagram: { encontrado: true, username: "analima.psi", seguidores: 1800, ultimo_post_dias: 3 },
    site: { tem_site: false },
    concorrentes: { posicao_negocio: 7, concorrentes: [{ titulo: "Clínica X", nota: 4.8, avaliacoes: 120 }] },
  },
});

const vazio = (): EntradaSpin => ({
  empresa: { negocio: "X", segmento: "Barbearia", cidade: "Recife" }, lead: { nome: "" }, respostas: {},
  auditoria: { nota: 0, revelacoes: [], etica: null, plano_interno: { areas: [] } }, dados: {},
});

const ficha = (g: ReturnType<typeof montarGuiaSpin>, r: string) => g.ficha.find((f) => f.rotulo === r)?.valor;

Deno.test("spin: estrutura completa", () => {
  const g = montarGuiaSpin(cheio());
  assertEquals(g.roteiro.map((r) => r.minutos), ["0–3", "3–7", "7–13", "13–19", "19–23", "23–30"]);
  assertEquals(g.perguntas.map((p) => p.letra), ["S", "P", "I", "N"]);
  for (const p of g.perguntas) assert(p.itens.length >= 2, p.letra);
  assert(g.achados.length >= 1 && g.achados.length <= 5);
  assert(g.subtitulo.includes("Reunião de 30 min") && g.subtitulo.includes("Fortaleza"));
  assert(g.objecoes.length >= 3 && g.objecoes.length <= 6);
  assert(g.anotacoes.length >= 4);
});

Deno.test("spin: usa o quiz", () => {
  const g = montarGuiaSpin(cheio());
  assertEquals(ficha(g, "De onde vêm os clientes"), "Indicação de outros clientes");
  assertEquals(ficha(g, "Maior desafio"), "agenda vazia às segundas");
  assert(g.perguntas[0].itens.some((x) => /indicação/i.test(x)), "S fala da indicação");
  assert(g.objecoes.some((o) => /retorno/i.test(o.objecao + o.resposta)), "objeção do 'depende do retorno'");
  assert(g.objecoes.some((o) => /indicação/i.test(o.objecao)), "objeção da indicação");
});

Deno.test("spin: ética do conselho", () => {
  const g = montarGuiaSpin(cheio());
  assert(g.regras.some((r) => r.includes("CFP")));
  const { regras: _r, ...resto } = g;
  assert(!/divulg\w* (o )?pre[çc]o|desconto|promo[çc][ãa]o/i.test(JSON.stringify(resto)), JSON.stringify(resto));
  assert(/paciente/i.test(JSON.stringify(resto)), "profissão de saúde fala em paciente");
});

Deno.test("spin: diagnóstico vazio não quebra", () => {
  const g = montarGuiaSpin(vazio());
  const t = JSON.stringify(g);
  assert(!/undefined|null|NaN/.test(t), t);
  assertEquals(ficha(g, "Faturamento"), "Perguntar na reunião");
  assert(g.achados.length >= 1);
  assertEquals(g.perguntas.map((p) => p.letra), ["S", "P", "I", "N"]);
});

Deno.test("spin: lead com tudo bom", () => {
  const e = cheio();
  e.auditoria.revelacoes = [];
  e.auditoria.plano_interno.areas = [
    { grupo: "google", nome: "Avaliações", nota: 9, rotulo: "Bom", encontrei: "300 avaliações." },
    { grupo: "site", nome: "Site", nota: 8, rotulo: "Bom", encontrei: "Site rápido e com WhatsApp." },
  ];
  e.dados.site = { tem_site: true, online: true };
  const g = montarGuiaSpin(e);
  assert(g.achados.length >= 1);
  assert(g.achados[0].achado.includes("Site rápido"), JSON.stringify(g.achados));
  assert(!/não aparece|sem site|não tem/i.test(g.tese), g.tese);
  assert(/bom nível/.test(g.tese), g.tese);
});

Deno.test("spin: tese parte do achado principal, não do TikTok", () => {
  const e = cheio();
  e.auditoria.revelacoes.push({ valor: "Fora", rotulo: "dos primeiros do Maps", texto: "Na busca por psicologia em Fortaleza, a sua empresa não aparece entre as 10 primeiras." });
  e.auditoria.plano_interno.areas.push({ grupo: "tiktok", nome: "TikTok", nota: 0, rotulo: "Ruim", encontrei: "Não encontramos o perfil." });
  const g = montarGuiaSpin(e);
  assert(!/tiktok/i.test(g.tese), g.tese);
  assert(/IA/.test(g.tese), g.tese); // a primeira revelação é a das IAs
  assert(g.perguntas[1].itens.some((x) => /Maps/.test(x)), "P pergunta do Maps");
  assert(g.achados.findIndex((a) => /TikTok/.test(a.achado)) === -1 || g.achados.at(-1)!.achado.includes("TikTok"), "TikTok vai por último");
});

Deno.test("spin: conta da implicação em branco", () => {
  const g = montarGuiaSpin(cheio());
  assertEquals(g.conta.linhas.length, 4);
  for (const l of g.conta.linhas) assert(l.valor.includes("___"), l.valor);
});

// ---------- com a saída real do auditar() (achados da revisão final) ----------
import { auditar } from "./auditoria.ts";
const real = (dados: any, respostas: Record<string, string>, ctx: { negocio: string; segmento: string; cidade: string }) =>
  montarGuiaSpin({ empresa: ctx, lead: { nome: "João Silva" }, respostas, auditoria: auditar(dados, respostas, ctx), dados });

Deno.test("spin real: advogado bem colocado com críticas sem resposta", () => {
  const g = real({
    google: { encontrado: true, titulo: "Silva Adv", nota: 4.7, avaliacoes: 300, reivindicado: true, site: "https://x.com", telefone: "1", tem_horario: true, fotos: 20, ultima_avaliacao_dias: 5, ultima_avaliacao_data: "01/12", taxa_resposta_pct: 90, avaliacoes_analisadas: 20, negativas_sem_resposta: 2 },
    concorrentes: { posicao_negocio: 1, total_listados: 10, concorrentes: [{ titulo: "Outro", nota: 4.5, avaliacoes: 50, tem_site: true, posicao: 2 }] },
    site: { tem_site: true, online: true, https: true, mobile: true, whatsapp: true, agendamento: true, sem_descricao: 0, paginas: 3, host: "x.com" },
    instagram: { pulado: true }, tiktok: { pulado: true }, ia: { pulado: true },
  }, { origem_clientes: "indicacao", tempo_resposta: "5min", investimento: "mais_2000", objetivo: "clientes" }, { negocio: "Silva Advocacia", segmento: "Advogado", cidade: "Recife" });
  const t = JSON.stringify(g);
  assert(!/paciente/i.test(t), "advogado atende clientes, não pacientes");
  assert(!/mais avaliações|não aparece entre os primeiros/i.test(g.tese), g.tese);
  assert(/crítica|sem resposta/i.test(g.tese), g.tese);
  assert(!g.perguntas[1].itens.some((x) => /Instagram/.test(x)), "sem Instagram, não pergunta do Instagram");
});

Deno.test("spin real: site fora do ar não vira 'não tem site'", () => {
  const g = real({ google: { falhou: true }, concorrentes: { falhou: true }, site: { tem_site: true, online: false, host: "y.com" }, instagram: { falhou: true }, tiktok: { pulado: true }, ia: { pulado: true } },
    {}, { negocio: "Y", segmento: "Barbearia", cidade: "Recife" });
  assert(/fora do ar/i.test(ficha(g, "Site") || ""), ficha(g, "Site"));
  assert(!/não tem (um )?site/i.test(JSON.stringify(g)), g.tese);
});

Deno.test("spin real: diagnóstico antigo sem quiz não inventa objetivo nem demora", () => {
  const g = real({ google: { falhou: true }, concorrentes: { falhou: true }, site: { tem_site: false }, instagram: { falhou: true }, tiktok: { pulado: true }, ia: { pulado: true } },
    {}, { negocio: "Z", segmento: "Contador", cidade: "Natal" });
  assert(!/O objetivo é/.test(g.tese), g.tese);
  assert(!/demora/i.test(g.tese), g.tese);
  assert(!/paciente/i.test(JSON.stringify(g)));
  assert(!/undefined|null|NaN/.test(JSON.stringify(g)));
});

Deno.test("spin real: veterinário fala em tutores", () => {
  const g = real({ google: { falhou: true }, concorrentes: { falhou: true }, site: { tem_site: false }, instagram: { pulado: true }, tiktok: { pulado: true }, ia: { pulado: true } },
    { objetivo: "clientes" }, { negocio: "Pet Vida", segmento: "Veterinário", cidade: "Natal" });
  assert(/tutores/.test(JSON.stringify(g)) && !/paciente/i.test(JSON.stringify(g)), g.objetivo[0]);
});

Deno.test("spin: IA citada em parte não vira 'eles citam outros nomes'", () => {
  const e = cheio();
  e.auditoria.revelacoes = [{ valor: "1 de 4", rotulo: "IAs recomendam você", texto: "ChatGPT cita a empresa; Gemini, Perplexity e Claude ainda não." }];
  const g = montarGuiaSpin(e);
  const q = g.perguntas[1].itens.join(" ");
  assert(!/citam outros nomes/.test(q), q);
  assert(/ChatGPT cita a empresa/.test(q), q);
  assert(!/cita outros nomes/.test(g.tese), g.tese);
});

// ---------- pontos pequenos da revisão final ----------
import { guiaSpinSeguro } from "./spin.ts";

Deno.test("spin: valor forjado no quiz ('constructor') não vira código na tela", () => {
  const e = cheio();
  e.respostas = { origem_clientes: "constructor", objetivo: "toString", tempo_resposta: "__proto__", investimento: "hasOwnProperty", faturamento: "valueOf" };
  const t = JSON.stringify(montarGuiaSpin(e));
  assert(!/function|native code|\[object/.test(t), t.slice(0, 300));
  assertEquals(ficha(montarGuiaSpin(e), "De onde vêm os clientes"), "Perguntar na reunião");
});

Deno.test("spin: depoimento 'condicionado' pede autorização; 'vedado' não sugere mostrar avaliações", () => {
  const e = cheio();
  e.auditoria.etica = { profissao: "Odontologia", conselho: "CFO", quem: "paciente", depoimentos: "condicionado", antes_depois: "condicionado", preco: "vedado" };
  e.dados.google = { encontrado: true, nota: 4.9, avaliacoes: 40 };
  const n = montarGuiaSpin(e).perguntas[3].itens.join(" ");
  assert(/avaliações/.test(n) && /autoriza/i.test(n), n);
  e.auditoria.etica.depoimentos = "vedado";
  assert(!/aparecessem no Instagram/.test(montarGuiaSpin(e).perguntas[3].itens.join(" ")));
});

Deno.test("guiaSpinSeguro: erro ao montar o guia vira null (o plano continua abrindo)", () => {
  const e = cheio();
  Object.defineProperty(e.auditoria, "revelacoes", { get() { throw new Error("formato novo"); } });
  assertEquals(guiaSpinSeguro(e), null);
  assert(guiaSpinSeguro(cheio()) !== null);
});
