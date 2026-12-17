type Pagina = { results: any[]; paging: { total: number } };

// Partition the exact interval, never truncate the selected period or deep-page ML.
export async function lerPedidosCompletos(
  get: (path: string) => Promise<any>, custId: string, inicio: string, fim: string,
  primeira?: Pagina,
): Promise<any[]> {
  const de = Date.parse(inicio + 'T00:00:00.000Z');
  const ate = Date.parse(fim + 'T23:59:59.999Z');
  if (!Number.isFinite(de) || !Number.isFinite(ate) || de > ate) throw new Error('Período inválido.');
  let chamadas = 0;
  const data = (t: number) => new Date(t).toISOString().replace('Z', '+00:00');
  const url = (a: number, b: number, offset: number) => `/orders/search?seller=${custId}&order.date_created.from=${encodeURIComponent(data(a))}&order.date_created.to=${encodeURIComponent(data(b))}&sort=date_asc&limit=50&offset=${offset}`;
  const ler = async (a: number, b: number, offset: number): Promise<Pagina> => {
    if (++chamadas > 4096) throw new Error('Consulta muito extensa; selecione um período menor. Nenhum total parcial foi apresentado.');
    return get(url(a, b, offset));
  };
  const validar = (p: Pagina) => {
    if (!Array.isArray(p?.results) || !Number.isSafeInteger(p.paging?.total) || p.paging.total < 0) throw new Error('Cobertura de pedidos não confirmada.');
  };
  const bloco = async (a: number, b: number, inicial?: Pagina): Promise<any[]> => {
    const p = inicial ?? await ler(a, b, 0);
    validar(p);
    const total = p.paging.total;
    if (total > 1000) {
      if (a === b) throw new Error('Não foi possível confirmar todos os pedidos deste intervalo.');
      const centro = a + Math.floor((b - a) / 2);
      const meio = b - a >= 86400000 ? Math.floor(centro / 86400000) * 86400000 + 86399999 : Math.floor(centro / 1000) * 1000 + 999;
      if (meio >= b) throw new Error('Não foi possível confirmar todos os pedidos deste intervalo.');
      const esquerda = await bloco(a, meio);
      const direita = await bloco(meio + 1, b);
      const unicos = new Map(esquerda.concat(direita).map(o => [o.id, o]));
      if (unicos.size !== total) throw new Error('Cobertura de pedidos mudou durante a leitura; tente novamente.');
      return [...unicos.values()];
    }
    const linhas = [...p.results];
    const offsets = Array.from({ length: Math.max(0, Math.ceil(total / 50) - 1) }, (_, i) => (i + 1) * 50);
    for (let i = 0; i < offsets.length; i += 6) {
      const paginas = await Promise.all(offsets.slice(i, i + 6).map(off => ler(a, b, off)));
      for (const pagina of paginas) {
        validar(pagina);
        if (pagina.paging.total !== total) throw new Error('Cobertura de pedidos mudou durante a leitura; tente novamente.');
        linhas.push(...pagina.results);
      }
    }
    if (linhas.length !== total || new Set(linhas.map(o => o.id)).size !== total) throw new Error('Cobertura de pedidos incompleta.');
    for (const o of linhas) {
      const t = Date.parse(o.date_created);
      if (o.id == null || String(o.seller?.id) !== custId) throw new Error('Loja dos pedidos não confirmada.');
      if (!Number.isFinite(t)) throw new Error('Período dos pedidos não confirmado.');
    }
    return linhas;
  };
  const pedidos = await bloco(de, ate, primeira);
  if (new Set(pedidos.map(o => o.id)).size !== pedidos.length) throw new Error('Cobertura de pedidos incompleta.');
  // ML search boundaries use a different timezone than date_created. The caller
  // reads a one-day envelope and projects only the exact inner UTC period.
  if (pedidos.some(o => Date.parse(o.date_created) < de - 864e5 || Date.parse(o.date_created) > ate + 864e5)) throw new Error('Período dos pedidos não confirmado.');
  return pedidos;
}