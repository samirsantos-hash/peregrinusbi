# Plano: trazer as partes confiáveis do registro

## Objetivo
Aplicar no painel só o que o registro tem de verificável: a projeção do fechamento do mês, identificada como estimativa, e a margem de contribuição por anúncio, mostrada somente quando houver custo cadastrado. Afirmações sem fonte (pesos do ranking, quedas de 40–70%, "80 posições") ficam de fora.

## Etapas
1. **Projeção do mês no Resumo**
   - Ao lado do cartão de Faturamento: "No ritmo atual, o mês fecha em ~R$ X (estimativa)".
   - Conta: faturamento pago do mês ÷ dias completos já contados × dias do mês. O dia de hoje fica fora.
   - Mostra "base: N de M dias". Com menos de 5 dias completos, não aparece projeção.
   - Comparação com o mês anterior completo, como todo KPI.
2. **Cadastro de custo por produto**
   - Nova tela em Anúncios → "Custos dos produtos": custo unitário por anúncio, editável por quem tem gestão (consultor/Peritus). Tiro e Analista só visualizam.
   - Importação opcional por arquivo com MLB e custo.
3. **Margem de contribuição por anúncio**
   - Coluna "Margem estimada" na lista de anúncios: preço − custo cadastrado − tarifa de venda e frete informados pelo Mercado Livre.
   - Sem custo: "Custo não cadastrado", nunca um número.
   - Total da loja ponderado pelo faturamento (soma sobre soma).
4. **Verificação**: testes das contas, conferência na tela e teste de carga antes, como de costume. Nada é publicado.

## Fora do plano
- Pesos e metas de ranking sem fonte oficial.
- A mudança de lentidão do registro (tirar o nome da loja das buscas e cache de 10 min).

## Detalhes técnicos
- Cálculo puro em `src/lib/projecaoMes.ts` e `src/lib/margemContribuicao.ts`, com testes em Vitest.
- Tabela `custos_produto` (seller_id, mlb, custo_unitario, atualizado_por, atualizado_em), única por (seller_id, mlb), RLS pela mesma visibilidade de loja; escrita via RPC que confere `ml_e_consultor`.
- Tarifas vêm de `ml-buscar-produtos` (listing_prices); se faltar, margem fica nula.
- Registrar a regra no AGENTS.md e o contrato em `docs/ml-gestao.md`.
