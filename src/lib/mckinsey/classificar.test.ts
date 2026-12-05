import { describe, expect, it } from 'vitest';
import { avaliarProntidao } from './prontidao';
import { calibrarCortesX, classificar, percentilValorVisivel, verificarConcentracao } from './classificar';
import type { CalibracaoX, Faixa, ReferenciaCarteira } from './classificar';

const alvo = { scoreQualidade: 100, bpcDentroFaixa: 100, reputacao: 'verde', riscoRuptura: 'sem', fullAtivo: true } as const;
const nota = (n: number) => avaliarProntidao({ ...alvo, scoreQualidade: n, bpcDentroFaixa: n,
  reputacao: null, riscoRuptura: null, fullAtivo: null });
const referencia: ReferenciaCarteira = {
  carteiraId: 'carteira-1', inicio: '2026-11-01', fim: '2026-11-30',
  ultimaJanelaFechada: true, coberturaCompleta: true,
  alvos: [10,20,30,40,50,60,70,80,90].map(n => ({ id: `MLB${n}`, prontidao: nota(n) })),
};
const cortes: CalibracaoX = { carteiraId: 'carteira-1', inicio: '2026-11-01', fim: '2026-11-30',
  baixo: 40, alto: 70, alvosReferencia: 9, alvosCalibrados: 9 };

describe('calibração e veto da McKinsey', () => {
  it('calibra X pela distribuição da carteira, não por 33/66 da escala bruta', () => {
    const c = calibrarCortesX(referencia);
    expect(c?.baixo).toBeCloseTo(36.6666667);
    expect(c?.alto).toBeCloseTo(63.3333333);
    expect(c?.inicio).toBe('2026-11-01');
    expect(c?.fim).toBe('2026-11-30');
  });

  it.each([{ coberturaCompleta: false }, { ultimaJanelaFechada: false }, { inicio: '2026-11-31' }])(
    'não calibra sem referência fechada completa: %j', alteracao => {
      expect(calibrarCortesX({ ...referencia, ...alteracao })).toBeNull();
    });

  it('não inventa cortes quando todas as notas coincidem', () => {
    expect(calibrarCortesX({ ...referencia, alvos: referencia.alvos.map(a => ({ ...a, prontidao: nota(90) })) })).toBeNull();
  });

  it('não usa referência de outra carteira ou corte ausente', () => {
    expect(classificar(80, nota(90), cortes, 'outra-carteira')).toBeNull();
    expect(classificar(80, nota(90), null, 'carteira-1')).toBeNull();
  });

  it('estoque rompido veta antes do corte mesmo com média 85', () => {
    const p = avaliarProntidao({ ...alvo, riscoRuptura: 'rompido' });
    expect(p.valor).toBe(85);
    expect(classificar(90, p, cortes, 'carteira-1')?.nivelX).toBe('baixo');
    expect(classificar(90, p, cortes, 'carteira-1')?.faixa).toBe('B');
  });

  it('reputação vermelha veta antes do corte mesmo com média 84', () => {
    const p = avaliarProntidao({ ...alvo, reputacao: 'vermelho' });
    expect(p.valor).toBe(84);
    expect(classificar(90, p, cortes, 'carteira-1')?.nivelX).toBe('baixo');
  });

  it('preço fora da faixa não veta', () => {
    const p = avaliarProntidao({ ...alvo, bpcDentroFaixa: 0 });
    expect(p.vetos).toEqual([]);
    expect(classificar(90, p, cortes, 'carteira-1')?.nivelX).toBe('alto');
  });

  it('ausência de Full não veta', () => {
    const p = avaliarProntidao({ ...alvo, fullAtivo: false });
    expect(p.vetos).toEqual([]);
    expect(classificar(90, p, cortes, 'carteira-1')?.nivelX).toBe('alto');
  });

  it('veto não libera classificação com cobertura insuficiente', () => {
    const p = avaliarProntidao({ ...alvo, scoreQualidade: null, bpcDentroFaixa: null, fullAtivo: null, riscoRuptura: null, reputacao: 'vermelho' });
    expect(p.valor).toBeNull();
    expect(classificar(90, p, cortes, 'carteira-1')).toBeNull();
  });

  it('Y mantém limites exatos 33 e 66', () => {
    expect(classificar(32.99, nota(90), cortes, 'carteira-1')?.nivelY).toBe('baixo');
    expect(classificar(33, nota(90), cortes, 'carteira-1')?.nivelY).toBe('medio');
    expect(classificar(65.99, nota(90), cortes, 'carteira-1')?.nivelY).toBe('medio');
    expect(classificar(66, nota(90), cortes, 'carteira-1')?.nivelY).toBe('alto');
  });

  it('filtro muda o percentil Y mas preserva a referência e o nível X', () => {
    const c = calibrarCortesX(referencia);
    const antes = c ? { ...c } : null;
    const y1 = percentilValorVisivel([100,200,300,400,500,600,700,800,900], 500);
    const y2 = percentilValorVisivel([500,600,700,800,900], 500);
    expect(y1).toBe(50);
    expect(y2).toBe(10);
    expect(classificar(y1, nota(50), c, 'carteira-1')?.nivelX).toBe('medio');
    expect(classificar(y2, nota(50), c, 'carteira-1')?.nivelX).toBe('medio');
    expect(c).toEqual(antes);
  });

  it('mapeia as nove células sem fabricar três células por faixa', () => {
    const faixas = [10,50,90].flatMap(y => [10,50,90].map(x => classificar(y, nota(x), cortes, 'carteira-1')?.faixa));
    expect(faixas).toEqual(['C','C','B','C','B','A','B','A','A']);
  });
});

describe('concentração por alvo, não por ação', () => {
  const alvos = (faixas: Faixa[]) => faixas.map((faixa, i) => ({ id: `MLB${i}`, faixa }));
  it('permite exatamente 70% em uma faixa', () => {
    const r = verificarConcentracao(alvos(['A','A','A','A','A','A','A','B','C','C']));
    expect(r.renderizarMatriz).toBe(true);
    expect(r.precisaRecalibrar).toBe(false);
  });
  it('acima de 70% bloqueia a matriz e solicita recalibração', () => {
    const r = verificarConcentracao(alvos(['A','A','A','A','A','A','A','A','B','C']));
    expect(r.renderizarMatriz).toBe(false);
    expect(r.precisaRecalibrar).toBe(true);
    expect(r.faixasConcentradas).toEqual(['A']);
  });
  it('repetir ações do mesmo alvo não muda concentração', () => {
    const lista = alvos(['A','A','A','A','A','A','A','B','C','C']);
    expect(verificarConcentracao([...lista, ...lista.slice(0,7)]).total).toBe(10);
    expect(verificarConcentracao([...lista, ...lista.slice(0,7)]).renderizarMatriz).toBe(true);
  });
});