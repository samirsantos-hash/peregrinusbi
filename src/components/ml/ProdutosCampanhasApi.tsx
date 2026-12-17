import { useState } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { chamarFuncaoMl } from '@/lib/mlFuncoes';
import { campanhaElegivel, PRODUTOS_INICIAIS } from '@/lib/produtosCampanhas';
import { brl, num } from '@/lib/format';
import { Button } from '@/components/ui/button';
import CopiarAnuncio from '@/components/ds/CopiarAnuncio';
import { Skeleton } from '@/components/ui/skeleton';

type Promo = { promotion_id: string | null; tipo: string; nome: string | null; nome_tipo: string; status: string; sugerido: number | null; vendedor_pct: number | null; meli_pct: number | null };
export default function ProdutosCampanhasApi({ accountId }: { accountId: string }) {
  const client = useQueryClient();
  const [limite, setLimite] = useState(PRODUTOS_INICIAIS);
  const lista = useQuery({ queryKey: ['ml-produtos-elegibilidade', accountId, limite], staleTime: 300_000, queryFn: async () => {
    const { data, error, count } = await supabase.from('ml_listings').select('item_id,titulo,link,estoque,preco,synced_at', { count: 'exact' })
      .eq('account_id', accountId).in('status', ['active', 'paused']).order('vendidos', { ascending: false, nullsFirst: false }).order('item_id').range(0, limite - 1);
    if (error) throw error;
    return { itens: data ?? [], total: count ?? 0 };
  }});
  const ids = lista.data?.itens.map(i => i.item_id) ?? [];
  const [aoVivo, setAoVivo] = useState(false);
  const consultarItem = (itemId: string) => chamarFuncaoMl<{ promocoes: Promo[] }>('ml-promotions-item', { account_id: accountId, item_id: itemId, aceita_cache: !aoVivo });
  // Até 3 consultas simultâneas (sem rajadas contra o ML); cada linha aparece assim que a sua resposta chega.
  const campanhas = useQuery({ queryKey: ['ml-campanhas-produtos-ao-vivo', accountId, ids], enabled: ids.length > 0, staleTime: 300_000, retry: false, queryFn: async () => {
    const fila = [...ids];
    const trabalhar = async () => {
      for (let itemId = fila.shift(); itemId; itemId = fila.shift()) {
        try { await client.fetchQuery({ queryKey: ['ml-campanhas-elegiveis-item', accountId, itemId], staleTime: 300_000, retry: false, queryFn: () => consultarItem(itemId) }); } catch { /* a linha mostra o erro do próprio item */ }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, ids.length) }, trabalhar));
    return true;
  }});
  const porItem = useQueries({ queries: ids.map(itemId => ({ queryKey: ['ml-campanhas-elegiveis-item', accountId, itemId], enabled: false, staleTime: 300_000, retry: false, queryFn: () => consultarItem(itemId) })) });
  const linha = (itemId: string) => {
    const q = porItem[ids.indexOf(itemId)];
    if (!q || (q.data === undefined && q.error == null)) return { pendente: campanhas.isFetching, lista: undefined, erro: undefined };
    if (q.error) return { pendente: false, lista: [] as Promo[], erro: q.error instanceof Error ? q.error.message : 'Consulta indisponível' };
    return { pendente: false, lista: (q.data?.promocoes ?? []).filter(p => campanhaElegivel(p.status)), erro: undefined };
  };
  return <section className="w-full min-w-0 space-y-4 border-t border-border py-5" aria-label="Tabela de produtos Mercado Livre">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="text-lg font-semibold">Tabela de produtos</h3><p className="text-sm text-muted-foreground">Mercado Livre · produtos sincronizados · campanhas elegíveis lidas nas últimas 3 horas (Atualizar lê agora)</p></div>
      <Button variant="outline" size="sm" disabled={lista.isFetching || campanhas.isFetching} onClick={async () => { setAoVivo(true); await client.invalidateQueries({ queryKey: ['ml-campanhas-elegiveis-item', accountId] }); void lista.refetch(); void campanhas.refetch(); }}><RefreshCw className="mr-2 h-4 w-4" />Atualizar campanhas</Button>
    </div>
    {lista.isLoading ? <Skeleton className="h-60 w-full" /> : lista.error ? <p role="alert" className="text-sm text-destructive">{lista.error.message}</p> : <>
      <p className="text-xs text-muted-foreground">{num(lista.data?.itens.length ?? 0)} de {num(lista.data?.total ?? 0)} produtos</p>
      <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-sm tabular-nums [&_td]:p-3 [&_td+td]:border-l [&_td+td]:border-border"><thead className="text-left text-muted-foreground bg-muted/30"><tr>{['Produto', 'Preço atual', 'Estoque atual', 'Campanhas elegíveis'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{lista.data?.itens.map(i => <tr className="even:bg-muted/15 hover:bg-muted/30" key={i.item_id}>
          <td className="p-2 min-w-48 max-w-72"><div className="flex items-start gap-2"><a className="text-primary hover:underline" href={i.link || `https://produto.mercadolivre.com.br/${i.item_id.replace('MLB', 'MLB-')}`} target="_blank" rel="noopener noreferrer">{i.titulo || i.item_id}<span className="block text-muted-foreground">{i.item_id}</span></a><CopiarAnuncio itemId={i.item_id} titulo={i.titulo ?? undefined} /></div></td>
          <td className="p-2 whitespace-nowrap">{i.preco == null ? 'Sem dado' : brl(i.preco, true)}</td><td className="p-2">{i.estoque == null ? 'Sem dado' : num(i.estoque)}</td>
          <td className="p-2 min-w-64">{(() => { const r = linha(i.item_id); return r.pendente ? <Skeleton className="h-8 w-full" /> : r.erro ? <span className="text-destructive">{r.erro}</span> : r.lista?.length ? <div className="space-y-2">{r.lista.map((p, idx) => <div key={`${p.promotion_id}:${p.tipo}:${idx}`}><p className="font-medium">{p.nome || p.nome_tipo}</p><p className="text-muted-foreground">{p.promotion_id || 'Desconto individual'}{p.sugerido != null ? ` · preço sugerido ${brl(p.sugerido, true)}` : ''}{p.vendedor_pct != null ? ` · loja ${num(p.vendedor_pct)}%` : ''}{p.meli_pct != null ? ` · ML ${num(p.meli_pct)}%` : ''}</p></div>)}</div> : <span className="text-muted-foreground">{r.lista ? 'Nenhuma campanha elegível retornada' : 'Aguardando consulta'}</span>; })()}</td>
        </tr>)}</tbody></table></div>
      {!lista.data?.itens.length && <p className="text-sm text-muted-foreground">Nenhum produto sincronizado disponível.</p>}
      <div className="flex justify-center gap-2">{limite < (lista.data?.total ?? 0) && <Button variant="outline" size="sm" disabled={campanhas.isFetching} onClick={() => setLimite(n => n + PRODUTOS_INICIAIS)}><ChevronDown className="mr-2 h-4 w-4" />Expandir · mais 10 produtos</Button>}{limite > PRODUTOS_INICIAIS && <Button variant="outline" size="sm" onClick={() => setLimite(PRODUTOS_INICIAIS)}><ChevronUp className="mr-2 h-4 w-4" />Recolher</Button>}</div>
    </>}
  </section>;
}