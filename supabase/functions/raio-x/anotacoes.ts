// Anotações do guia SPIN, que a equipe escreve durante a reunião (SÓ USO INTERNO).
// Várias pessoas podem escrever ao mesmo tempo: cada caixa tem uma trava curta. Quem está escrevendo numa caixa
// trava só aquela caixa, renovando a trava enquanto escreve; se fechar a página, a trava vence sozinha.
// Funções puras: testadas em anotacoes_test.ts. A troca atômica da trava fica no banco (raio_x_anotar).

// as caixas do guia (spin.ts usa os mesmos ids) e o campo livre de observações
export const CAMPOS_ANOTACAO = ["por_semana", "valor_medio", "origem", "dor", "tentou", "proximo", "observacoes"] as const;
export type CampoAnotacao = (typeof CAMPOS_ANOTACAO)[number];
export const ANOTACAO_MAX = 5000;
export const TRAVA_SEGUNDOS = 20;

type Acao = "editar" | "salvar" | "soltar";
const ACOES: Acao[] = ["editar", "salvar", "soltar"];

export function validarAnotacao(b: any): { campo: CampoAnotacao; acao: Acao; texto: string } | { erro: string } {
  if (!b || typeof b !== "object") return { erro: "Pedido inválido." };
  if (typeof b.campo !== "string" || !(CAMPOS_ANOTACAO as readonly string[]).includes(b.campo)) return { erro: "Campo inválido." };
  if (!ACOES.includes(b.acao)) return { erro: "Ação inválida." };
  const texto = b.texto ?? "";
  if (typeof texto !== "string") return { erro: "Texto inválido." };
  if (texto.length > ANOTACAO_MAX) return { erro: `A anotação pode ter no máximo ${ANOTACAO_MAX} caracteres.` };
  return { campo: b.campo as CampoAnotacao, acao: b.acao, texto };
}

export type LinhaAnotacao = {
  campo: string; texto: string; salvo_por: string | null; salvo_em: string | null;
  editando_por: string | null; editando_nome: string | null; editando_ate: string | null;
};
export type VisaoCampo = { texto: string; salvo_por: string | null; salvo_em: string | null; editando: string | null };

// o que a página recebe: o texto de cada caixa e, se outra pessoa está escrevendo nela agora, o nome dela
export function visaoAnotacoes(linhas: LinhaAnotacao[], meuId: string, agora = Date.now()): Record<string, VisaoCampo> {
  const v: Record<string, VisaoCampo> = Object.create(null);
  for (const l of linhas) {
    if (!(CAMPOS_ANOTACAO as readonly string[]).includes(l.campo)) continue;
    const ate = l.editando_ate ? Date.parse(l.editando_ate) : 0;
    const outro = !!l.editando_por && l.editando_por !== meuId && ate > agora;
    v[l.campo] = { texto: l.texto || "", salvo_por: l.salvo_por || null, salvo_em: l.salvo_em || null, editando: outro ? (l.editando_nome || "Alguém da equipe") : null };
  }
  return v;
}

// nome que aparece em "Tharis está escrevendo…" e "Salvo · Tharis"
export function nomeCurto(m: { nome?: string | null; email?: string | null }): string {
  return String(m.nome || "").trim().split(/\s+/)[0] || String(m.email || "").split("@")[0] || "Alguém da equipe";
}
