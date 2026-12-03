// Qualificação comercial do lead (só para a Maranata: nunca aparece para o lead).
// Soma pontos de capacidade de investir + dor visível no diagnóstico e devolve
// uma temperatura para a equipe saber por quem começar.

export type Temperatura = "quente" | "morno" | "frio";
export type Qualificacao = { pontos: number; temperatura: Temperatura; motivos: string[] };

const FATURAMENTO: Record<string, [number, string]> = {
  ate_10k: [0, "fatura até R$ 10 mil/mês"],
  "10_30k": [2, "fatura R$ 10 a 30 mil/mês"],
  "30_100k": [3, "fatura R$ 30 a 100 mil/mês"],
  "100k_mais": [4, "fatura acima de R$ 100 mil/mês"],
};
const INVESTIMENTO: Record<string, [number, string]> = {
  nada: [0, "não investe em marketing"],
  impulsiono: [1, "só impulsiona posts"],
  ate_500: [1, "investe até R$ 500/mês"],
  "500_2000": [2, "investe R$ 500 a 2 mil/mês"],
  mais_2000: [3, "investe mais de R$ 2 mil/mês"],
};

export function qualificar(resp: Record<string, string>, nota: number, dados: any): Qualificacao {
  let pontos = 0;
  const motivos: string[] = [];
  const f = FATURAMENTO[resp.faturamento] ?? [1, "não informou o faturamento"];
  pontos += f[0]; motivos.push(f[1]);
  const i = INVESTIMENTO[resp.investimento];
  if (i) { pontos += i[0]; motivos.push(i[1]); }
  // quem não investe nada mas quer começar: a disposição também conta para a equipe saber por quem começar
  const DISPOSTO: Record<string, [number, string]> = {
    ate_300: [1, "quer começar a investir até R$ 300/mês"], "300_1000": [2, "quer começar a investir R$ 300 a 1 mil/mês"],
    "1000_mais": [3, "quer começar a investir mais de R$ 1 mil/mês"], depende: [1, "investiria se vir retorno"], nao: [0, "não quer investir por enquanto"],
  };
  const dp = resp.investimento === "nada" ? DISPOSTO[resp.disposto_investir] : undefined;
  if (dp) { pontos += dp[0]; motivos.push(dp[1]); }

  if (resp.objetivo === "clientes" || resp.objetivo === "ticket") { pontos += 1; motivos.push(resp.objetivo === "clientes" ? "quer mais clientes novos em 90 dias" : "quer vender mais por cliente em 90 dias"); }
  if (nota < 6) { pontos += 1; motivos.push(`nota ${String(nota).replace(".", ",")}: muita coisa para ajustar`); }
  const temSite = !!(dados?.site?.tem_site && dados.site.online !== false);
  if (!temSite) { pontos += 1; motivos.push("não tem site próprio"); }
  if (resp.tempo_resposta === "demora" || resp.tempo_resposta === "mesmo_dia") { pontos += 1; motivos.push("demora para responder mensagens"); }
  const g = dados?.google;
  if (g?.encontrado && typeof g.avaliacoes === "number" && g.avaliacoes < 50) { pontos += 1; motivos.push(`só ${g.avaliacoes} avaliações no Google`); }
  if (g && !g.encontrado && !g.falhou) { pontos += 1; motivos.push("não aparece no Google Maps"); }

  // sem verba e sem faturamento, não passa de morno
  let temperatura: Temperatura = pontos >= 7 ? "quente" : pontos >= 4 ? "morno" : "frio";
  if (temperatura === "quente" && resp.faturamento === "ate_10k" && (resp.investimento === "nada" || !resp.investimento) && !["300_1000", "1000_mais"].includes(resp.disposto_investir)) temperatura = "morno";
  return { pontos, temperatura, motivos };
}
