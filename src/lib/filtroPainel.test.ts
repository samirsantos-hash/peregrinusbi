import { describe, expect, it } from 'vitest';
import { filtrarPeriodoLoja } from './filtroPainel';
import { periodoSelecionado } from '../../supabase/functions/ml-analise-loja/periodoSelecionado';

describe('loja e período confirmados', () => {
  const linhas = [
    { sellerId: 'londrina', date: '2026-11-20', valor: 10 },
    { sellerId: 'londrina', date: '2026-11-21', valor: 20 },
    { sellerId: 'londrina', date: '2026-11-27', valor: 30 },
    { sellerId: 'outra', date: '2026-11-21', valor: 999 },
  ];
  it('todos os valores pertencem somente à loja selecionada', () => {
    expect(filtrarPeriodoLoja(linhas, { sellerId: 'outra', inicio: '2026-11-21', fim: '2026-11-27' }).map(l => l.valor)).toEqual([999]);
  });
  it('respeita as duas datas inclusivas em todos os valores', () => {
    expect(filtrarPeriodoLoja(linhas, { sellerId: 'londrina', inicio: '2026-11-21', fim: '2026-11-27' }).map(l => l.valor)).toEqual([20, 30]);
  });
  it('período sem medição não volta para o histórico inteiro', () => {
    expect(filtrarPeriodoLoja(linhas, { sellerId: 'londrina', inicio: '2026-10-01', fim: '2026-10-07' })).toEqual([]);
  });
  it('resumo consulta as datas escolhidas e sete dias anteriores, não trinta', () => {
    expect(periodoSelecionado('2026-11-21', '2026-11-27', new Date('2026-11-28T04:09:00Z'))).toEqual({
      periodo: { inicio: '2026-11-21', fim: '2026-11-27' }, anterior: { inicio: '2026-11-14', fim: '2026-11-20' }, dias: 7,
    });
  });
  it('não altera silenciosamente datas futuras ou inválidas', () => {
    expect(() => periodoSelecionado('2026-11-21', '2026-11-28', new Date('2026-11-28T04:09:00Z'))).toThrow();
    expect(() => periodoSelecionado('2026-02-30', '2026-03-01')).toThrow();
  });
});