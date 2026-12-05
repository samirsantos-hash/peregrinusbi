import { describe, expect, it } from 'vitest';
import { agruparEmLotes, ordenarLotes } from './lotes';
import type { AlvoComPlano, Esforco, LotePlano } from './lotes';
import type { AcaoAnuncio } from '@/lib/queries/planoAcaoAnuncio';

const acao: AcaoAnuncio = { id: 'titulo', categoria: 'titulo', prioridade: 1,
  titulo: 'Reescrever o título', instrucao: 'Título com problema confirmado.', impactoScore: 18, icone: 'titulo' };
const alvo = (id: number): AlvoComPlano => ({
  sellerId: 'cical', faixa: 'A', bloqueios: [], faturamentoCentavos: 10000,
  esforcoPorAcao: { titulo: 'baixo', ficha: 'medio' },
  plano: { item_id: `${id}`, item_name: `Produto ${id}`, mlbLink: `https://produto.mercadolivre.com.br/MLB-${id}`, acoes: [acao] },
});
const lote = (chave: string, faturamentoCentavos: number, esforco: Esforco): LotePlano => ({
  chave, faturamentoCentavos, esforco, diretriz: acao, faixa: 'A', bloqueios: [], itens: [], prioridade: 0,
});

describe('lotes reaproveitam ações existentes sem ponderar receita', () => {
  it('140 ações iguais viram um lote expansível com exatamente 140 itens', () => {
    const r = agruparEmLotes(Array.from({ length: 140 }, (_, i) => alvo(i + 1)));
    expect(r.lotes).toHaveLength(1);
    expect(r.lotes[0].itens).toHaveLength(140);
    expect(r.lotes[0].faturamentoCentavos).toBe(1400000);
    expect(r.totalCentavos).toBe(1400000);
  });

  it('um anúncio com duas ações mantém R$100 no total, não R$200', () => {
    const a = alvo(1);
    a.plano.acoes.push({ ...acao, id: 'ficha', categoria: 'ficha_tecnica', titulo: 'Completar características' });
    const r = agruparEmLotes([a]);
    expect(r.lotes).toHaveLength(2);
    expect(r.totalCentavos).toBe(10000);
    expect(r.alvosComPlano).toBe(1);
  });

  it('não mistura bloqueios distintos em uma mesma diretriz', () => {
    expect(agruparEmLotes([{ ...alvo(1), faixa: 'B', bloqueios: ['estoque'] },
      { ...alvo(2), faixa: 'B', bloqueios: ['reputação'] }]).lotes).toHaveLength(2);
  });

  it('maior valor vem primeiro mesmo com esforço alto', () => {
    const r = ordenarLotes([lote('baixo', 20000, 'baixo'), lote('alto', 30000, 'alto')]);
    expect(r.map(l => l.chave)).toEqual(['alto', 'baixo']);
    expect(r.map(l => l.faturamentoCentavos)).toEqual([30000, 20000]);
  });

  it('esforço desempata somente valores iguais', () => {
    expect(ordenarLotes([lote('alto', 30000, 'alto'), lote('medio', 30000, 'medio'),
      lote('baixo', 30000, 'baixo')]).map(l => l.esforco)).toEqual(['baixo', 'medio', 'alto']);
  });

  it('Semana filtra esforço baixo e mantém ordenação por valor', () => {
    expect(ordenarLotes([lote('pequeno', 10000, 'baixo'), lote('grande', 90000, 'alto'),
      lote('maior-baixo', 20000, 'baixo')], 'Semana').map(l => l.chave)).toEqual(['maior-baixo', 'pequeno']);
  });

  it('Trimestre inclui todos os esforços e ordena pelo valor medido', () => {
    expect(ordenarLotes([lote('baixo', 10000, 'baixo'), lote('medio', 20000, 'medio'),
      lote('alto', 90000, 'alto')], 'Trimestre').map(l => l.chave)).toEqual(['alto', 'medio', 'baixo']);
  });

  it('não inventa esforço de uma ação desconhecida', () => {
    const r = agruparEmLotes([{ ...alvo(1), esforcoPorAcao: {} }]);
    expect(r.lotes).toHaveLength(0);
    expect(r.semEsforco).toEqual([{ mlb: 'MLB1', acaoId: 'titulo' }]);
  });

  it('não transforma receita desconhecida em zero', () => {
    const r = agruparEmLotes([{ ...alvo(1), faturamentoCentavos: null }]);
    expect(r.lotes).toHaveLength(0);
    expect(r.semReceita).toEqual(['MLB1']);
  });
});