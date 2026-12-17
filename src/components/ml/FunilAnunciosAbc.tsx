import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import ImpressoesFunil from '@/components/ml/ImpressoesFunil';
import { chamarFuncaoMl } from '@/lib/mlFuncoes';
import { classificarAbc, type ItemVendas } from '@/lib/anuncio/curvaAbc';
import { brl, num, pct } from '@/lib/format';

type Dados = { periodo: { inicio: string; fim: string }; itens: ItemVendas[]; coberturaCompleta: boolean; catalogoCompleto: boolean };
const dataBr = (s: string) => s.split('-').reverse().join('/');

/** Dias anteriores de mesma duração, para comparar impressões. */
function diasAnteriores(atual: string[]): string[] {
  if (!atual.length) return [];
  const inicio = new Date(`${atual[0]}T00:00:00Z`);
  return atual.map((_, i) => new Date(inicio.getTime() - (atual.length - i) * 86_400_000).toISOString().slice(0, 10));
}

/** Impressões de publicidade + participação real de cada anúncio no faturamento, com classe ABC. */
export default function FunilAnunciosAbc({ custId, datas }: { custId: string; datas: string[] }) {
  const atual = useMemo(() => [...new Set(datas)].sort(), [datas]);
  const anterior = useMemo(() => diasAnteriores(atual), [atual]);
  // Mesma chave da Curva ABC: reaproveita o resultado já buscado.
  const q = useQuery({
    queryKey: ['ml-curva-abc', custId, 30], enabled: !!custId, retry: false,
    queryFn: async () => {
      const d = await chamarFuncaoMl<Dados>('ml-analise-loja', { cust_id: custId, modo: 'curvaABC', dias: 30 });
      if (!d.coberturaCompleta || !d.catalogoCompleto) throw new Error('Cobertura incompleta; classificação suspensa.');
      return d;
    },
  });
  const abc = useMemo(() => { try { return q.data ? classificarAbc(q.data.itens, 'faturamento') : null; } catch { return null; } }, [q.data]);

  return <div className="mt-5 grid gap-4 lg:grid-cols-3">
    {atual.length > 0 && <ImpressoesFunil custId={custId} atual={atual} anterior={anterior} />}
    <section className="noite-vidro min-w-0 rounded-2xl p-4 lg:col-span-2" aria-label="Principais anúncios no faturamento">
      <h4 className="text-sm font-medium text-muted-foreground">Principais anúncios · participação no faturamento</h4>
      {q.data && <p className="mt-1 text-xs text-muted-foreground">{dataBr(q.data.periodo.inicio)} – {dataBr(q.data.periodo.fim)} · pedidos pagos · últimos 30 dias completos</p>}
      {q.isLoading ? <Skeleton className="mt-3 h-32 w-full" /> : q.isError || !abc ? <p role="alert" className="mt-3 text-xs text-muted-foreground">{q.error instanceof Error ? q.error.message : 'Participação indisponível.'}</p> : abc.itens.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Sem vendas pagas no período.</p> :
        <div className="mt-3 overflow-x-auto"><table className="w-full text-xs tabular-nums">
          <thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-2 font-medium">Anúncio</th><th className="py-1 pr-2 text-right font-medium">Faturamento</th><th className="py-1 pr-2 text-right font-medium">Participação</th><th className="py-1 pr-2 text-right font-medium">Acumulado</th><th className="py-1 text-center font-medium">Curva</th></tr></thead>
          <tbody>{abc.itens.slice(0, 10).map(i => <tr key={i.mlb} className="border-t border-border/50">
            <td className="max-w-[260px] truncate py-1.5 pr-2" title={i.titulo}>{i.titulo}<span className="block text-[10px] text-muted-foreground">{i.mlb} · {num(i.unidades)} un.</span></td>
            <td className="py-1.5 pr-2 text-right">{brl(i.faturamentoCents / 100)}</td>
            <td className="py-1.5 pr-2 text-right font-medium">{pct(i.participacao * 100, 1)}</td>
            <td className="py-1.5 pr-2 text-right text-muted-foreground">{pct(i.acumulado * 100, 1)}</td>
            <td className="py-1.5 text-center"><span className="rounded-md border border-border px-1.5 py-0.5 font-semibold">{i.classe}</span></td>
          </tr>)}</tbody>
        </table>
        <p className="mt-2 text-[11px] text-muted-foreground">Participação = faturamento do anúncio ÷ faturamento total da loja. Curva A até 80% acumulado, B até 95%, C o restante. {abc.resumo.map(r => `${r.classe}: ${r.itens} anúncios (${pct(r.participacaoValor * 100, 1)})`).join(' · ')}</p></div>}
    </section>
  </div>;
}
