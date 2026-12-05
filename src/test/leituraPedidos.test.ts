import { describe, expect, it } from 'vitest';
import { lerPedidosCompletos } from '../../supabase/functions/ml-analise-loja/leituraPedidos';
import { projetarPedidos } from '../../supabase/functions/_shared/mlAnaliseLoja';

const inicio = '2026-11-01', fim = '2026-11-30';
const criar = (n: number) => Array.from({ length: n }, (_, id) => ({ id: id + 1, seller: { id: 123 }, date_created: new Date(Date.parse(inicio) + id * 60000).toISOString() }));
function servidor(pedidos: ReturnType<typeof criar>, alterar?: (p: any, offset: number) => any) {
  const offsets: number[] = [];
  const get = async (path: string) => {
    const url = new URL(path, 'https://example.test');
    const de = Date.parse(url.searchParams.get('order.date_created.from') ?? '');
    const ate = Date.parse(url.searchParams.get('order.date_created.to') ?? '');
    const off = Number(url.searchParams.get('offset'));
    offsets.push(off);
    if (off >= 1000) throw new Error('Offset profundo recusado');
    const rows = pedidos.filter(o => Date.parse(o.date_created) >= de && Date.parse(o.date_created) <= ate);
    const p = { results: rows.slice(off, off + 50), paging: { total: rows.length } };
    return alterar ? alterar(p, off) : p;
  };
  return { get, offsets };
}
describe('Leitura completa de pedidos por intervalos', () => {
  it('lê 10.001 pedidos sem truncar nem pedir offsets profundos', async () => {
    const s = servidor(criar(10001));
    const resultado = await lerPedidosCompletos(s.get, '123', inicio, fim);
    expect(resultado).toHaveLength(10001);
    expect(new Set(resultado.map(o => o.id)).size).toBe(10001);
    expect(Math.max(...s.offsets)).toBeLessThan(1000);
  });
  it('divide também um dia com mais de 1.000 pedidos sem perder a fronteira', async () => {
    const pedidos = criar(1440);
    const s = servidor(pedidos);
    expect(await lerPedidosCompletos(s.get, '123', inicio, inicio)).toEqual(pedidos);
  });
  it('aceita zero apenas com cobertura confirmada', async () => {
    expect(await lerPedidosCompletos(servidor([]).get, '123', inicio, fim)).toEqual([]);
  });
  it('rejeita páginas faltantes', async () => {
    const s = servidor(criar(100), (p, off) => off ? { ...p, results: [] } : p);
    await expect(lerPedidosCompletos(s.get, '123', inicio, fim)).rejects.toThrow('incompleta');
  });
  it('rejeita total alterado durante a paginação', async () => {
    const s = servidor(criar(100), (p, off) => off ? { ...p, paging: { total: 101 } } : p);
    await expect(lerPedidosCompletos(s.get, '123', inicio, fim)).rejects.toThrow('mudou');
  });
  it('rejeita pedidos de outra loja', async () => {
    await expect(lerPedidosCompletos(servidor(criar(1)).get, '456', inicio, fim)).rejects.toThrow('Loja');
  });
  it('não aceita duplicatas como cobertura completa', async () => {
    const pedidos = criar(2); pedidos[1].id = pedidos[0].id;
    await expect(lerPedidosCompletos(servidor(pedidos).get, '123', inicio, fim)).rejects.toThrow('incompleta');
  });
  it('rejeita divergência entre total pai e intervalos filhos', async () => {
    let primeira = true;
    const s = servidor(criar(1001), p => {
      if (primeira) { primeira = false; return { ...p, paging: { total: 1002 } }; }
      return p;
    });
    await expect(lerPedidosCompletos(s.get, '123', inicio, fim)).rejects.toThrow('mudou');
  });
  it('não inclui os dias do envelope nos totais do período selecionado', async () => {
    const pedidos = ['2026-10-31T23:59:59Z', '2026-11-01T00:00:00Z', '2026-11-30T23:59:59Z', '2026-12-01T00:00:00Z'].map((date_created, i) => ({ ...criar(1)[0], id: i + 1, date_created, status: 'paid', order_items: [{ item: { id: 'MLB123' }, quantity: 1, unit_price: 100 }] }));
    const lidos = await lerPedidosCompletos(servidor(pedidos).get, '123', '2026-10-31', '2026-12-01');
    const atual = projetarPedidos(lidos, inicio, fim);
    expect(lidos).toHaveLength(4);
    expect(atual.pedidos).toBe(2);
    expect(atual.faturamento).toBe(200);
  });
  it('rejeita datas muito além da fronteira de fuso da consulta', async () => {
    const s = servidor(criar(1), p => ({ ...p, results: [{ ...p.results[0], date_created: '2026-12-03T00:00:00Z' }] }));
    await expect(lerPedidosCompletos(s.get, '123', inicio, fim)).rejects.toThrow('Período');
  });
});