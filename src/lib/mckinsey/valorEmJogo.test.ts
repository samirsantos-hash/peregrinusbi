import { describe, expect, it } from 'vitest';
import { agregarPedidosAbc } from '../../../supabase/functions/ml-analise-loja/abcPedidos';
import { calcularValorEnvolvido } from './valorEmJogo';
import type { BaseReceitaMckinsey } from './tipos';

const contexto = { sellerId: 'cical', inicio: '2026-11-01', fim: '2026-11-30' };
const base: BaseReceitaMckinsey = {
  ...contexto, coberturaCompleta: true,
  itens: [{ mlb: 'MLB123', faturamentoCents: 12550 }, { mlb: 'MLB456', faturamentoCents: 0 }],
};

describe('valor envolvido da McKinsey é faturamento realizado', () => {
  it('usa o faturamento de pedidos pagos, não vendas canceladas nem outro período', () => {
    const pedido = (id: number, status: string, dia: string, quantidade: number) => ({
      id, seller: { id: '478284644' }, status, date_created: `${dia}T12:00:00Z`, currency_id: 'BRL',
      order_items: [{ item: { id: 'MLB123', title: 'Produto' }, quantity: quantidade, unit_price: 62.75 }],
    });
    const itens = agregarPedidosAbc([
      pedido(1, 'paid', '2026-11-15', 2),
      pedido(2, 'cancelled', '2026-11-15', 8),
      pedido(3, 'paid', '2026-10-31', 10),
    ], '478284644', contexto.inicio, contexto.fim);
    expect(calcularValorEnvolvido(['MLB123'], { ...base, itens }, contexto).totalCentavos).toBe(12550);
  });

  it('não repete receita quando o mesmo anúncio participa de várias ações', () => {
    expect(calcularValorEnvolvido(['MLB123', 'MLB123'], base, contexto).totalCentavos).toBe(12550);
  });

  it('zero medido permanece zero, ausência permanece desconhecida', () => {
    const r = calcularValorEnvolvido(['MLB456', 'MLB789'], base, contexto);
    expect(r.porAnuncio).toEqual([
      { mlb: 'MLB456', faturamentoCentavos: 0 }, { mlb: 'MLB789', faturamentoCentavos: null },
    ]);
    expect(r.totalCentavos).toBeNull();
    expect(r.semBase).toEqual(['MLB789']);
  });

  it('não apresenta subtotal confirmado como total quando falta um anúncio', () => {
    const r = calcularValorEnvolvido(['MLB123', 'MLB789'], base, contexto);
    expect(r.subtotalConfirmadoCentavos).toBe(12550);
    expect(r.totalCentavos).toBeNull();
  });

  it.each([
    { sellerId: 'outra-loja' }, { inicio: '2026-10-01' }, { fim: '2026-12-01' }, { coberturaCompleta: false },
  ])('não mistura loja, janela ou leitura incompleta: %j', diferenca => {
    expect(calcularValorEnvolvido(['MLB123'], { ...base, ...diferenca }, contexto).totalCentavos).toBeNull();
  });

  it.each([null, NaN, Infinity, -1, 125.5])('não transforma valor inválido em receita: %s', faturamentoCents => {
    const r = calcularValorEnvolvido(['MLB123'], { ...base, itens: [{ mlb: 'MLB123', faturamentoCents }] }, contexto);
    expect(r.totalCentavos).toBeNull();
  });

  it('rejeita agregado duplicado em vez de duplicar o faturamento', () => {
    const r = calcularValorEnvolvido(['MLB123'], { ...base, itens: [...base.itens, base.itens[0]] }, contexto);
    expect(r.totalCentavos).toBeNull();
  });
});