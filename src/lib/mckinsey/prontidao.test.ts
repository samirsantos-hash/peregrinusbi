import { describe, expect, it } from 'vitest';
import { PESOS_PRONTIDAO } from './pesos';
import { calcularProntidao, notasDe } from './prontidao';
import type { AlvoProntidao } from './prontidao';

const alvo: AlvoProntidao = {
  scoreQualidade: 80, bpcDentroFaixa: 0,
  reputacao: 'verde', riscoRuptura: 'sem', fullAtivo: true,
};

describe('prontidão interna aprovada', () => {
  it('mantém os cinco pesos aprovados sem alterar os KPIs existentes', () => {
    expect(PESOS_PRONTIDAO).toEqual({ qualidade: 30, preco: 25, reputacao: 20, estoque: 15, logistica: 10 });
  });

  it('zero medido reduz a nota; nulo redistribui o peso', () => {
    const zero = calcularProntidao(notasDe(alvo));
    const nulo = calcularProntidao(notasDe({ ...alvo, bpcDentroFaixa: null }));
    expect(zero.cobertura).toBe(100);
    expect(zero.valor).toBe(69);
    expect(nulo.cobertura).toBe(75);
    expect(nulo.valor).toBe(92);
  });

  it.each([['verde', 100], ['amarelo', 60], ['vermelho', 20]] as const)('reputação %s tem nota interna %i', (reputacao, nota) => {
    expect(notasDe({ ...alvo, reputacao }).reputacao).toBe(nota);
  });

  it.each([['sem', 100], ['risco', 40], ['rompido', 0]] as const)('estoque %s tem nota interna %i', (riscoRuptura, nota) => {
    expect(notasDe({ ...alvo, riscoRuptura }).estoque).toBe(nota);
  });

  it.each([[true, 100], [false, 40]] as const)('Full %s tem nota interna %i', (fullAtivo, nota) => {
    expect(notasDe({ ...alvo, fullAtivo }).logistica).toBe(nota);
  });

  it('não confunde ausência de reputação, estoque e Full com nota baixa', () => {
    const notas = notasDe({ ...alvo, reputacao: null, riscoRuptura: null, fullAtivo: null });
    expect(notas.reputacao).toBeNull();
    expect(notas.estoque).toBeNull();
    expect(notas.logistica).toBeNull();
  });

  it('abaixo de 50% de cobertura não classifica', () => {
    const r = calcularProntidao({ qualidade: 90, estoque: 100 });
    expect(r.cobertura).toBe(45);
    expect(r.valor).toBeNull();
    expect(r.ausentes).toEqual(['preco', 'reputacao', 'logistica']);
  });

  it('50% de cobertura permite nota com confiança média', () => {
    const r = calcularProntidao({ qualidade: 80, reputacao: 100 });
    expect(r.cobertura).toBe(50);
    expect(r.valor).toBe(88);
    expect(r.confianca).toBe('media');
  });

  it('80% de cobertura tem confiança alta', () => {
    expect(calcularProntidao({ qualidade: 80, preco: 70, estoque: 100, logistica: 100 }).confianca).toBe('alta');
  });

  it.each([NaN, Infinity, -1, 101])('não usa nota inválida %s como medida', qualidade => {
    const r = calcularProntidao({ qualidade, preco: 100 });
    expect(r.cobertura).toBe(25);
    expect(r.valor).toBeNull();
    expect(r.ausentes).toContain('qualidade');
  });
});