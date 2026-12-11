import type { BaseReceitaMckinsey, ContextoReceitaMckinsey, ValorEnvolvidoMckinsey } from './tipos';

/**
 * Valor envolvido é receita realizada, não oportunidade de receita adicional.
 * Recebe agregados já confirmados de pedidos pagos; não lê pedidos pessoais,
 * não estima vendas e não soma descontos, benchmarks ou receita de outra janela.
 * Um anúncio pode ter várias ações, mas entra só uma vez no total.
 */
export function calcularValorEnvolvido(
  anunciosEnvolvidos: string[],
  base: BaseReceitaMckinsey | null,
  contexto: ContextoReceitaMckinsey,
): ValorEnvolvidoMckinsey {
  const anuncios = [...new Set(anunciosEnvolvidos)];
  const contextoConfirmado = Boolean(base?.coberturaCompleta &&
    contexto.sellerId && contexto.inicio && contexto.fim &&
    base.sellerId === contexto.sellerId &&
    base.inicio === contexto.inicio && base.fim === contexto.fim);
  const receitas = new Map<string, number | null>();
  if (contextoConfirmado && base) {
    for (const item of base.itens) {
      const valor = item.faturamentoCents;
      // Duplicatas no agregado indicam uma base ambígua, não duas receitas.
      if (receitas.has(item.mlb)) {
        receitas.set(item.mlb, null);
        continue;
      }
      receitas.set(item.mlb, typeof valor === 'number' &&
        Number.isSafeInteger(valor) && valor >= 0 ? valor : null);
    }
  }
  const porAnuncio = anuncios.map(mlb => ({
    mlb,
    faturamentoCentavos: /^MLB\d+$/.test(mlb) ? receitas.get(mlb) ?? null : null,
  }));
  const semBase = porAnuncio.filter(a => a.faturamentoCentavos === null).map(a => a.mlb);
  const subtotalConfirmadoCentavos = porAnuncio.reduce((s, a) => s + (a.faturamentoCentavos ?? 0), 0);
  if (!Number.isSafeInteger(subtotalConfirmadoCentavos)) {
    throw new Error('Faturamento envolvido fora do limite de precisão.');
  }
  return {
    totalCentavos: contextoConfirmado && semBase.length === 0 ? subtotalConfirmadoCentavos : null,
    subtotalConfirmadoCentavos,
    porAnuncio,
    semBase,
  };
}