import { exigirPermissao } from '../_shared/permissoes.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { requireEnv } from '../_shared/env.ts';
import { tokenAtual } from '../_shared/mlTokenAtual.ts';
import { anexarVisitas, janelaAnalise, projetarPedidos } from '../_shared/mlAnaliseLoja.ts';
import { lerQualidade } from '../_shared/mlMelhorias.ts';
import { amostraCampanhas } from '../_shared/mlCampanhasDiagnostico.ts';
import { janelaMensal, projetarCancelamentosMensais } from './cancelamentosMensais.ts';
import { agregarPedidosAbc, lerCatalogoAbc } from './abcPedidos.ts';
import { lerPromoDoItem, participa, nomeTipo } from '../_shared/mlPromocoes.ts';
import { lerParticipacaoPromocoes } from './participacaoPromocoes.ts';
import { lerConstrucaoAnuncios } from './construcaoAnuncios.ts';
import { lerRespostaAnuncios, validarPeriodoResposta } from './respostaAnuncios.ts';
import { lerExperienciaAnuncios } from './experienciaAnuncios.ts';
import { experienciaPedidos } from './experienciaPedidos.ts';
import { lerVendasHoje } from './vendasHoje.ts';
import { periodoSelecionado } from './periodoSelecionado.ts';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const user = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: auth } = await user.auth.getUser();
  if (!auth.user) return json({ error: 'Faça login.' }, 401);
  const body = z.object({ cust_id: z.string().regex(/^\d+$/), inicio: z.string().optional(), fim: z.string().optional(), item_ids: z.array(z.string().regex(/^MLB\d+$/)).min(1).max(20).optional(), offset: z.number().int().min(0).max(20000).optional(), modo: z.enum(['resumo', 'full', 'vendas7d', 'vendas30d', 'campanhasDiagnostico', 'cancelamentosMensais', 'curvaABC', 'participacaoPromocoes', 'diagnosticoConstrucao', 'diagnosticoResposta', 'diagnosticoExperiencia', 'hoje']), dias: z.union([z.literal(7), z.literal(30)]).optional(), anterior: z.boolean().optional(), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional() }).safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: 'Informe loja e análise válidas.' }, 400);
  const { cust_id, modo } = body.data;
  let selecionado: ReturnType<typeof periodoSelecionado>;
  if (['resumo', 'cancelamentosMensais', 'vendas7d', 'vendas30d'].includes(modo)) {
    try { selecionado = periodoSelecionado(body.data.inicio, body.data.fim); }
    catch (e) { return json({ error: e instanceof Error ? e.message : 'Período inválido.' }, 400); }
  }
  if (['diagnosticoConstrucao', 'diagnosticoResposta', 'diagnosticoExperiencia'].includes(modo) && (!body.data.item_ids?.length || new Set(body.data.item_ids).size !== body.data.item_ids.length)) return json({ error: 'Informe de 1 a 20 anúncios distintos.' }, 400);
  if (modo === 'diagnosticoResposta' || modo === 'diagnosticoExperiencia') {
    try { validarPeriodoResposta(body.data.inicio ?? '', body.data.fim ?? ''); }
    catch { return json({ error: 'Informe 30 dias completos para visitas e vendas.' }, 400); }
  }
  let mensal: ReturnType<typeof janelaMensal> | undefined;
  if (modo === 'cancelamentosMensais') {
    try { mensal = selecionado ? { ...selecionado.periodo, mes: selecionado.periodo.inicio.slice(0, 7), parcial: false } : janelaMensal(body.data.mes ?? ''); }
    catch (e) { return json({ error: e instanceof Error ? e.message : 'Informe um mês válido.' }, 400); }
  }
  const negado = await exigirPermissao(req, ['curvaABC', 'diagnosticoConstrucao', 'diagnosticoResposta', 'diagnosticoExperiencia'].includes(modo) ? 'correlacoes.visualizar' : modo === 'full' ? 'full.visualizar' : ['campanhasDiagnostico', 'participacaoPromocoes'].includes(modo) ? 'promocoes.visualizar' : ['resumo.visualizar', 'reputacao.visualizar', 'publicidade.visualizar', 'correlacoes.visualizar']); if (negado) return negado;
  // Reuse existing store visibility; developer status does not grant business access.
  const { data: vis, error: visError } = await user.from('ml_sync_tema').select('account_id').eq('cust_id', cust_id).limit(1);
  if (visError || !vis?.length) return json({ error: 'Loja sem conexão disponível na sua carteira.' }, 403);
  const db = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'));
  const { data: conta } = await db.from('ml_accounts').select('id').eq('id', vis[0].account_id).eq('status', 'active').maybeSingle();
  if (!conta) return json({ error: 'Loja não conectada.' }, 404);
  const token = await tokenAtual(db, conta.id);
  if (!token?.access_token) return json({ error: 'Autorização indisponível.' }, 409);
  const access = token.access_token, started = Date.now();
  async function get(path: string): Promise<any> {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      if (Date.now() - started > 95_000) throw new Error('Consulta incompleta; tente novamente.');
      const r = await fetch('https://api.mercadolibre.com' + path, { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(8000), ...(modo === 'diagnosticoExperiencia' ? { redirect: 'error' as const } : {}) });
      if (r.ok) return r.json();
      if (tentativa === 0 || tentativa === 2) console.warn('ml-analise-loja leitura', modo, r.status, path.split('?')[0].replace(/\d{6,}/g, ':id'));
      if (!['curvaABC', 'participacaoPromocoes', 'diagnosticoConstrucao', 'diagnosticoResposta', 'diagnosticoExperiencia'].includes(modo) || tentativa === 2 || (r.status !== 429 && r.status < 500)) throw new Error('O Mercado Livre não disponibilizou todos os dados desta análise.');
      await new Promise(resolve => setTimeout(resolve, 500 * (tentativa + 1)));
    }
    throw new Error('Leitura indisponível.');
  }
  try {
    if (modo === 'diagnosticoExperiencia') return json(await lerExperienciaAnuncios(get, cust_id, body.data.item_ids ?? [], body.data.inicio ?? '', body.data.fim ?? ''));
    if (modo === 'diagnosticoResposta') return json(await lerRespostaAnuncios(get, cust_id, body.data.item_ids ?? [], body.data.inicio ?? '', body.data.fim ?? ''));
    if (modo === 'diagnosticoConstrucao') return json(await lerConstrucaoAnuncios(get, cust_id, body.data.item_ids ?? []));
    if (modo === 'hoje') return json(await lerVendasHoje(get, cust_id));
    if (modo === 'participacaoPromocoes') return json(await lerParticipacaoPromocoes(get, cust_id, body.data.offset ?? 0));
    const dias = modo === 'curvaABC' ? body.data.dias ?? 30 : modo === 'vendas7d' ? 7 : 30;
    // curvaABC anterior: same-length window immediately before the current one.
    const base = modo === 'curvaABC' && body.data.anterior ? new Date(Date.now() - dias * 864e5) : new Date();
    const periodo = mensal ?? selecionado?.periodo ?? janelaAnalise(base, dias);
    const completo = mensal ?? (selecionado ? { inicio: modo === 'resumo' ? selecionado.anterior.inicio : selecionado.periodo.inicio, fim: selecionado.periodo.fim } : janelaAnalise(base, modo === 'resumo' ? 60 : dias));
    const orders: any[] = [];
    const MAX = 10000;
    // Read a one-day envelope for monthly timezone boundaries, then bound in UTC.
    const consultaInicio = mensal ? new Date(Date.parse(completo.inicio) - 864e5).toISOString().slice(0, 10) : completo.inicio;
    const consultaFim = mensal ? new Date(Date.parse(completo.fim) + 864e5).toISOString().slice(0, 10) : completo.fim;
    const url = (off: number) => `/orders/search?seller=${cust_id}&order.date_created.from=${encodeURIComponent(consultaInicio + 'T00:00:00.000Z')}&order.date_created.to=${encodeURIComponent(consultaFim + 'T23:59:59.999Z')}&sort=date_asc&limit=50&offset=${off}`;
    const first = await get(url(0));
    if (!Array.isArray(first.results) || !Number.isSafeInteger(first.paging?.total) || first.paging.total < 0) throw new Error('Cobertura de pedidos não confirmada.');
    if (modo === 'campanhasDiagnostico') {
      // Bounded capability check, never a performance series or raw-order response.
      const amostra = amostraCampanhas(first.results);
      const { data: promos } = await db.from('ml_promotions').select('promotion_id').eq('account_id', conta.id);
      const { data: ofertas } = await db.from('ml_promotion_items').select('offer_id, promotion_id, item_id').eq('account_id', conta.id).limit(1000);
      const ids = new Set((promos ?? []).map(p => String(p.promotion_id)));
      const diagnostico = { consultados: 0, disponiveis: 0, indisponiveis: 0, comDetalhes: 0, comCampanha: 0, comOferta: 0, comItem: 0, comQuantidade: 0, campanhaReconhecida: 0, ofertaReconhecida: 0, campanhasNumericas: 0, status: {} as Record<string, number>, campos: [] as string[] };
      const campos = new Set<string>();
      const permitidos = ['details', 'type', 'items', 'id', 'quantity', 'amounts', 'total', 'seller', 'supplier', 'campaign_id', 'offer_id', 'promotion_id', 'funding_mode'];
      for (const o of amostra) {
        if (Date.now() - started > 75_000) break;
        diagnostico.consultados++;
        try {
          const res = await fetch(`https://api.mercadolibre.com/orders/${encodeURIComponent(String(o.id))}/discounts`, { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(5000) });
          diagnostico.status[String(res.status)] = (diagnostico.status[String(res.status)] ?? 0) + 1;
          if (!res.ok) { diagnostico.indisponiveis++; continue; }
          const d = await res.json();
          diagnostico.disponiveis++;
          const details = Array.isArray(d.details) ? d.details : [];
          if (details.length) diagnostico.comDetalhes++;
          let campanha = false, oferta = false, item = false, quantidade = false;
          for (const detail of details) {
            for (const key of Object.keys(detail ?? {})) if (permitidos.includes(key)) campos.add(key);
            const cid = detail.supplier?.campaign_id ?? detail.campaign_id ?? detail.promotion_id;
            campanha ||= (typeof cid === 'string' || typeof cid === 'number') && String(cid).length > 0;
            if (typeof cid === 'number') diagnostico.campanhasNumericas++;
            if (cid != null && ids.has(String(cid))) diagnostico.campanhaReconhecida++;
            const oid = detail.supplier?.offer_id ?? detail.offer_id;
            if (oid != null && (ofertas ?? []).some(f => String(f.offer_id) === String(oid) && (detail.items ?? []).some((i: any) => i.id === f.item_id))) diagnostico.ofertaReconhecida++;
            oferta ||= typeof detail.supplier?.offer_id === 'string' || typeof detail.offer_id === 'string';
            for (const key of Object.keys(detail.supplier ?? {})) if (permitidos.includes(key)) campos.add('supplier.' + key);
            for (const i of Array.isArray(detail.items) ? detail.items : []) {
              item ||= typeof i.id === 'string';
              quantidade ||= typeof i.quantity === 'number';
              for (const key of Object.keys(i ?? {})) if (permitidos.includes(key)) campos.add('items.' + key);
            }
          }
          if (campanha) diagnostico.comCampanha++;
          if (oferta) diagnostico.comOferta++;
          if (item) diagnostico.comItem++;
          if (quantidade) diagnostico.comQuantidade++;
        } catch { diagnostico.indisponiveis++; }
      }
      diagnostico.campos = [...campos].sort();
      return json({ periodo, diagnostico, amostra: true, atribuicaoConfirmada: false, consultadoEm: new Date().toISOString() });
    }
    const total: number = first.paging.total;
    if (total > MAX) return json({ error: 'Há mais de 10.000 pedidos no período; análise suspensa para não apresentar totais parciais.' }, 422);
    if (modo === 'curvaABC' && total > 1000) {
      // Orders search may reject deep offsets; bound each complete UTC day instead.
      for (let t = Date.parse(completo.inicio); t <= Date.parse(completo.fim); t += 864e5) {
        const dia = new Date(t).toISOString().slice(0, 10);
        const diaUrl = (off: number) => `/orders/search?seller=${cust_id}&order.date_created.from=${dia}T00:00:00.000Z&order.date_created.to=${dia}T23:59:59.999Z&sort=date_asc&limit=50&offset=${off}`;
        const p = await get(diaUrl(0));
        if (!Array.isArray(p.results) || !Number.isSafeInteger(p.paging?.total) || p.paging.total < 0 || p.paging.total > 1000) throw new Error('Volume diário acima da janela disponível; escolha sete dias ou tente novamente.');
        const linhas = [...p.results];
        for (let off = 50; off < p.paging.total; off += 50) {
          const pagina = await get(diaUrl(off));
          if (!Array.isArray(pagina.results) || pagina.paging?.total !== p.paging.total) throw new Error('Cobertura diária não confirmada.');
          linhas.push(...pagina.results);
        }
        if (new Set(linhas.map(o => o.id)).size !== p.paging.total) throw new Error('Cobertura diária incompleta.');
        orders.push(...linhas);
      }
    } else orders.push(...first.results);
    const offsets: number[] = [];
    if (!(modo === 'curvaABC' && total > 1000)) for (let off = 50; off < total; off += 50) offsets.push(off);
    const concorrencia = modo === 'curvaABC' ? 3 : 10;
    for (let i = 0; i < offsets.length; i += concorrencia) {
      const pages = await Promise.all(offsets.slice(i, i + concorrencia).map(o => get(url(o))));
      for (const p of pages) {
        if (!Array.isArray(p.results) || p.paging?.total !== total) throw new Error('Cobertura de pedidos não confirmada.');
        orders.push(...p.results);
      }
    }
    const unicos = new Map(orders.map(o => [o.id, o]));
    orders.length = 0; orders.push(...unicos.values());
    if (orders.length !== total || orders.some(o => String(o.seller?.id) !== cust_id)) return json({ error: 'Não foi possível confirmar todos os pedidos da loja e do período; análise suspensa para não apresentar totais parciais.' }, 422);
    if (modo === 'curvaABC') {
      if (orders.length !== total) throw new Error('Cobertura de pedidos não confirmada.');
      const vendidos = agregarPedidosAbc(orders, cust_id, periodo.inicio, periodo.fim);
      const catalogo = await lerCatalogoAbc(get, cust_id);
      const itens = new Map(vendidos.map(i => [i.mlb, i]));
      for (const mlb of catalogo) if (!itens.has(mlb)) itens.set(mlb, { mlb, titulo: mlb, sku: null, unidades: 0, faturamentoCents: 0, pedidos: 0, ultimaVenda: null, status: null });
      const ids = [...itens.keys()];
      for (let off = 0; off < ids.length; off += 20) {
        // Current metadata is optional: a forbidden item (e.g. moderated or closed) must not suspend paid-sales totals.
        const parte = ids.slice(off, off + 20), attrs = '&attributes=id,seller_id,title,seller_custom_field,status';
        let lote: any = await get(`/items?ids=${parte.join(',')}${attrs}`).catch(() => null);
        if (!Array.isArray(lote)) {
          lote = [];
          for (const id of parte) { const r = await get(`/items?ids=${id}${attrs}`).catch(() => null); if (Array.isArray(r)) lote.push(...r); }
        }
        for (const entry of lote) {
          if (entry.code !== 200) continue; // sales remain even if current metadata is unavailable
          const item = entry.body;
          if (String(item?.seller_id) !== cust_id) throw new Error('Loja do anúncio não confirmada.');
          const i = itens.get(item.id);
          if (i) { i.titulo = item.title ?? i.titulo; i.sku = item.seller_custom_field ?? null; i.status = item.status ?? null; }
        }
      }
      return json({ periodo, itens: [...itens.values()], experienciaPedidos: experienciaPedidos(orders, cust_id, periodo.inicio, periodo.fim), coberturaCompleta: true, catalogoCompleto: true, universoCatalogo: catalogo.length, consultadoEm: new Date().toISOString() });
    }
    if (mensal) {
      if (orders.length !== total || orders.some(o => String(o.seller?.id) !== cust_id)) return json({ error: 'Cobertura ou loja dos pedidos não confirmada.' }, 422);
      const limitados = orders.filter(o => {
        const timestamp = Date.parse(o.date_created);
        if (!Number.isFinite(timestamp)) throw new Error('Data do pedido não confirmada.');
        const dia = new Date(timestamp).toISOString().slice(0, 10);
        return dia >= mensal.inicio && dia <= mensal.fim;
      });
      const resultado = projetarCancelamentosMensais(limitados, mensal.inicio, mensal.fim);
      return json({ periodo: mensal, ...resultado, coberturaCompleta: true, fonte: 'api', consultadoEm: new Date().toISOString() });
    }
    const atual = projetarPedidos(orders, periodo.inicio, periodo.fim);
    if (modo === 'vendas7d' || modo === 'vendas30d') {
      // Paid units and revenue per listing over complete UTC days; no buyer data.
      return json({ periodo, itens: atual.itens.map(i => ({ id: i.id, unidades: i.unidades, faturamento: Math.round(i.faturamento * 100) / 100 })), consultadoEm: new Date().toISOString() });
    }
    if (modo === 'resumo') {
      const anteriorFim = new Date(Date.parse(periodo.inicio) - 864e5).toISOString().slice(0, 10);
      const anterior = projetarPedidos(orders, completo.inicio, anteriorFim);
      let visits: any = null;
      try { visits = await get(`/users/${cust_id}/items_visits/time_window?last=60&unit=day`); } catch { /* unknown stays null */ }
      const enrich = (p: ReturnType<typeof projetarPedidos>) => {
        const { serie, visitas } = anexarVisitas(p.serie, visits?.results);
        const { itens: _, ...clean } = p;
        return { ...clean, serie, visitas, conversao: visitas != null && visitas > 0 ? p.pedidos / visitas : null };
      };
      return json({ periodo, anteriorPeriodo: { inicio: completo.inicio, fim: anteriorFim }, atual: enrich(atual), anterior: enrich(anterior), consultadoEm: new Date().toISOString() });
    }
    // Candidate universe is actual paid demand, never lifetime sold_quantity.
    const ranked = [...atual.itens].sort((a, b) => b.faturamento - a.faturamento);
    const candidates: any[] = [];
    for (let off = 0; off < ranked.length && candidates.length < 20; off += 20) {
      const ids = ranked.slice(off, off + 20).map(i => i.id);
      let items = await get(`/items?ids=${ids.join(',')}`).catch(() => null);
      if (!Array.isArray(items)) {
        items = [];
        for (const id of ids) {
          const item = await get(`/items/${id}`).catch(() => null);
          if (item) items.push({ code: 200, body: item });
        }
      }
      for (const entry of items) {
        const item = entry.body;
        if (entry.code !== 200 || String(item?.seller_id) !== cust_id) continue;
        const demand = atual.itens.find(i => i.id === item.id);
        if (!demand) continue;
        let qualidade: any = null;
        try { qualidade = lerQualidade(await get(`/item/${item.id}/performance`)); } catch { /* unknown */ }
        // Original dimensions only; thumbnails do not prove low resolution.
        const fotos = (item.pictures ?? []).map((p: any) => {
          const m = typeof p.max_size === 'string' ? p.max_size.match(/^(\d+)x(\d+)$/) : null;
          return m ? { largura: Number(m[1]), altura: Number(m[2]) } : { largura: null, altura: null };
        });
        candidates.push({ id: item.id, titulo: item.title, sku: item.seller_custom_field ?? null, link: item.permalink, foto: item.thumbnail ?? null, estoque: typeof item.available_quantity === 'number' ? item.available_quantity : null, logistica: item.shipping?.logistic_type ?? null, flex: Array.isArray(item.shipping?.tags) ? (item.shipping.logistic_type === 'self_service' || item.shipping.tags.includes('self_service_in')) : null, estoqueFull: item.shipping?.logistic_type === 'fulfillment' && typeof item.available_quantity === 'number' ? item.available_quantity : null, status: item.status, saude: typeof item.health === 'number' ? item.health : null, qualidade, fotos, unidades: demand.unidades, faturamento: demand.faturamento, diario: atual.serie.map(d => ({ data: d.data, faturamento: demand.diario[d.data] ?? 0 })) });
        if (candidates.length === 20) break;
      }
    }
    // Completeness checklist: unread sources stay null, never 'absent'.
    for (let i = 0; i < candidates.length; i += 3) {
      await Promise.all(candidates.slice(i, i + 3).map(async c => {
        try {
          const bruto = await get(`/seller-promotions/items/${c.id}?app_version=v2`);
          if (!Array.isArray(bruto)) throw new Error('x');
          const parsed = bruto.map(lerPromoDoItem);
          if (parsed.some(p => p === null)) throw new Error('x');
          const m = new Map<string, string>();
          for (const p of parsed) if (p && participa(p.status)) m.set(`${p.tipo}:${p.promotion_id ?? p.offer_id ?? p.tipo}`, p.nome ?? nomeTipo(p.tipo));
          c.promocoes = [...m.values()];
        } catch { c.promocoes = null; }
      }));
    }
    try {
      const { data: grupos, error } = await db.from('ml_ads_ads').select('external_id, status').eq('account_id', conta.id).limit(5000);
      if (error) throw error;
      const ativos = new Set((grupos ?? []).filter((g: any) => g.status === 'active').map((g: any) => g.external_id));
      for (const c of candidates) c.ads = grupos && grupos.length ? ativos.has(c.id) : null;
    } catch { for (const c of candidates) c.ads = null; }
    return json({ periodo, candidatos: candidates, universoVendido: ranked.length, limite: 20, consultadoEm: new Date().toISOString(), elegibilidadeFull: null });
  } catch (e) { return json({ error: e instanceof Error ? e.message : 'Leitura indisponível.' }, 502); }
});