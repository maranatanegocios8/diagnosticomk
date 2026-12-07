# Guia SPIN da reunião, na área interna

## Por quê
Depois do diagnóstico, alguém da equipe faz uma reunião de ~30 min com o lead. Hoje o roteiro (ex.: Guia_SPIN_Andrei_Starley.pdf) é montado à mão. O dono quer gerar esse guia dentro da área interna, a partir do que o diagnóstico e o quiz já coletaram, para conduzir a reunião usando SPIN Selling.

## Metas
- Botão "Guia da reunião (SPIN)" no plano interno de cada diagnóstico pronto.
- Guia no formato do PDF do Andrei: objetivo, ficha rápida, achados (com a ligação com a dor), tese provável, roteiro de 30 min (Abertura 0–3, S 3–7, P 7–13, I 13–19, N 19–23, Diagnóstico + fechamento 23–30), perguntas S/P/I/N, conta da implicação, objeções rápidas, fechamento, regras ("×"), espaço de anotações.
- Imprimir / salvar PDF com visual de documento (fundo claro, A4).

## Não-metas
- Nada de pesquisa fora do diagnóstico (formação, registro no conselho, preços em Doctoralia, convênio). O que o diagnóstico não sabe fica em branco (`___`) para preencher na reunião.
- Sem IA escrevendo o texto. Sem salvar o guia no banco (é recalculado a cada abertura, como o plano interno).

## Anti-metas
- Inventar fato sobre o lead (preço, nº de pacientes, ticket).
- Prometer número de resultado ou sugerir algo que fere a ética da profissão (preço, depoimento, antes e depois, quando o conselho proíbe).
- Expor o guia fora da área interna (só com login da equipe, como o `?interno`).

## Abordagens consideradas
1. **Regras (escolhida).** Funções em `spin.ts`, no mesmo estilo de `auditoria.ts`/`playbook.ts`: cada pergunta e achado sai dos dados do lead. Grátis, instantâneo, nunca inventa. Texto um pouco mais "de modelo".
2. IA escreve o guia (OpenRouter, que o projeto já usa para testar os chats de IA): texto mais natural, mas custa por guia, demora alguns segundos e pode afirmar coisas que o diagnóstico não sabe; exigiria revisão a cada guia.
3. IA + pesquisa na web para preencher a ficha: descartada pelo dono ("usa o que o diagnóstico já tem").

## Como
- `supabase/functions/raio-x/spin.ts`: `montarGuiaSpin(entrada)` puro, testado em `spin_test.ts`. Entrada: empresa (negócio, segmento, cidade), nome do lead, respostas do quiz (rótulos de `ROTULOS_RESPOSTAS`), resultado de `auditar` (nota, revelações, áreas com nota e "o que encontramos", ética) e dados brutos úteis (avaliações e nota no Google, seguidores, concorrentes à frente).
- Regras principais:
  - **Ficha rápida:** ramo, cidade, nota geral, faturamento, investimento (e "disposto a investir"), de onde vêm os clientes, tempo de resposta, objetivo em 90 dias, maior desafio, Google (nota/avaliações), Instagram (seguidores/último post), site (tem/não tem).
  - **Achados (até 5):** as revelações do diagnóstico + as áreas de nota mais baixa, cada uma com "ligação com a dor" ligada ao objetivo do quiz. Instrução: "escolha 3".
  - **Tese provável:** frase montada de objetivo + origem dos clientes + maior lacuna (ex.: depende de indicação e não aparece no Google nem nas IAs).
  - **S:** confirma o que o quiz disse (origem, agenda, tempo de resposta) e pergunta o que falta (ticket médio, quantos atendimentos por semana, capacidade).
  - **P:** uma pergunta por achado principal.
  - **I:** perguntas de custo + a conta `___ clientes/mês perdidos × R$ ___ = R$ ___/mês`, com dica de onde tirar os números.
  - **N:** perguntas que fazem o lead dizer o valor de resolver, ligadas ao objetivo.
  - **Objeções:** escolhidas pelas respostas (investe nada / depende do retorno, "indicação já basta", "já tentei agência", "vou pensar", "não tenho tempo").
  - **Fechamento e regras:** sair com data marcada; não criticar o que ele fez; não prometer números; regras de ética da profissão quando houver (`etica`).
- `?interno` passa a devolver também `spin` (mesma checagem de login; nada muda para o lead).
- `interno.html`: botão no topo do plano → tela do guia (rota própria, "← Voltar ao plano", "Imprimir / salvar PDF"), com estilo de impressão claro.

## Fica para quem constrói
Texto exato das perguntas e objeções, desde que sigam as regras acima; layout da tela, seguindo o visual do PDF do Andrei (tabelas simples, cabeçalho com nome/ramo/cidade/"Reunião de 30 min").
