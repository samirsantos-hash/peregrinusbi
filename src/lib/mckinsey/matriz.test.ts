import { describe, expect, it } from 'vitest';
import { montarMatriz } from './classificar';
import type { AlvoParaMatriz, CalibracaoX } from './classificar';
import { avaliarProntidao } from './prontidao';

const cortes: CalibracaoX = { carteiraId: 'carteira', inicio: '2026-11-01', fim: '2026-11-30',
  baixo: 40, alto: 70, alvosReferencia: 10, alvosCalibrados: 10 };
const pronto = { scoreQualidade: 100, bpcDentroFaixa: 100, reputacao: 'verde', riscoRuptura: 'sem', fullAtivo: true } as const;
const alvos = (): AlvoParaMatriz[] => Array.from({ length: 10 }, (_, i) => ({
  sellerId: 'loja', plano: { item_id: `${i + 1}`, item_name: `Produto ${i + 1}`,
    mlbLink: `https://produto.mercadolivre.com.br/MLB-${i + 1}`,
    acoes: [{ id: 'titulo', categoria: 'titulo', prioridade: 1, titulo: 'Corrigir título',
      instrucao: 'Problema confirmado.', impactoScore: 18, icone: 'titulo' }] },
  esforcoPorAcao: { titulo: 'baixo' }, bloqueios: [], faturamentoCentavos: (i + 1) * 10000,
  prontidao: avaliarProntidao(pronto),
}));

describe('matriz e plano compartilham a mesma seleção', () => {
  it('cada ponto produz linha e o faturamento reconcilia com os itens únicos', () => {
    const r = montarMatriz(alvos(), cortes, 'carteira', false);
    expect(r.classificados).toHaveLength(10);
    expect(r.lotes.flatMap(l => l.itens)).toHaveLength(10);
    expect(r.totalCentavos).toBe(550000);
    expect(r.concentracao.renderizarMatriz).toBe(true);
  });

  it('sem ação não entra no gráfico, plano ou universo de percentil', () => {
    const lista = alvos();
    const primeiro = lista[0];
    if (!primeiro) throw new Error('Fixture sem primeiro alvo');
    primeiro.plano.acoes = [];
    const r = montarMatriz(lista, cortes, 'carteira', false);
    expect(r.classificados).toHaveLength(9);
    expect(r.totalCentavos).toBe(540000);
    expect(r.semPlano).toEqual(['loja|1']);
  });

  it('receita ausente não vira zero nem percentil de baixa oportunidade', () => {
    const lista = alvos();
    const primeiro = lista[0];
    if (!primeiro) throw new Error('Fixture sem primeiro alvo');
    primeiro.faturamentoCentavos = null;
    const r = montarMatriz(lista, cortes, 'carteira', false);
    expect(r.classificados).toHaveLength(9);
    expect(r.semBase[0]?.ausentes).toEqual(['faturamento realizado confirmado']);
  });

  it('mês parcial sinaliza sem alterar nenhum cálculo', () => {
    const completa = montarMatriz(alvos(), cortes, 'carteira', false);
    const parcial = montarMatriz(alvos(), cortes, 'carteira', true);
    expect(parcial.periodoParcial).toBe(true);
    expect(parcial.classificados).toEqual(completa.classificados);
    expect(parcial.totalCentavos).toBe(completa.totalCentavos);
  });

  it('concentração degenerada bloqueia gráfico, não esconde o plano', () => {
    const r = montarMatriz(alvos().map(a => ({ ...a, faturamentoCentavos: 10000 })), cortes, 'carteira', false);
    expect(r.concentracao.renderizarMatriz).toBe(false);
    expect(r.concentracao.precisaRecalibrar).toBe(true);
    expect(r.lotes.length).toBeGreaterThan(0);
  });

  it('veto preserva média 85 e coloca o ponto na faixa baixa', () => {
    const lista = alvos();
    const ultimo = lista[9];
    if (!ultimo) throw new Error('Fixture sem último alvo');
    ultimo.prontidao = avaliarProntidao({ ...pronto, riscoRuptura: 'rompido' });
    const r = montarMatriz(lista, cortes, 'carteira', false);
    const vetado = r.classificados.find(a => a.plano.item_id === '10');
    expect(vetado?.prontidao.valor).toBe(85);
    expect(vetado?.nivelX).toBe('baixo');
    expect(vetado?.posicaoX).toBe(20);
    expect(vetado?.faixa).toBe('B');
    expect(vetado?.bloqueios).toEqual(['estoque rompido']);
    expect(r.lotes.find(l => l.faixa === 'B' && l.bloqueios.includes('estoque rompido'))?.itens[0]?.mlb).toBe('MLB10');
  });
});