import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useContaMl } from '@/components/dashboard/RupturaApi';
import { resumirImpressoesAds } from '@/lib/impressoesAds';
import { num } from '@/lib/format';
import { Skeleton } from '@/components/ui/skeleton';
import { DeltaCapsula } from '@/components/dashboard/visaoGeral/KpiVidro';

export default function ImpressoesFunil({ custId, atual, anterior }: { custId: string; atual: string[]; anterior: string[] }) {
  const conta = useContaMl(custId);
  const datas = [...anterior, ...atual].sort();
  const inicio = datas[0] ?? '';
  const fim = datas[datas.length - 1] ?? '';
  const q = useQuery({ queryKey: ['ml-ads-resumo-diario', conta.data, inicio, fim], enabled: !!conta.data && datas.length > 0, staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('ml_ads_resumo_diario', { p_account_id: conta.data ?? '', p_inicio: inicio, p_fim: fim });
      if (error) throw error;
      return (data ?? []).map((r) => ({ dia: r.dia, prints: r.prints == null ? null : Number(r.prints), cost: r.cost == null ? null : Number(r.cost) }));
    }, retry: false });
  const a = resumirImpressoesAds(atual, q.data ?? []), p = resumirImpressoesAds(anterior, q.data ?? []);
  const comparavel = a.cobertura === a.dias && p.cobertura === p.dias && a.total != null && p.total != null && p.total > 0;
  const delta = comparavel && a.total != null && p.total != null ? (a.total / p.total - 1) * 100 : null;
  return <section className="noite-vidro min-w-0 rounded-2xl p-4" aria-label="Impressões de publicidade no funil">
    <h4 className="text-sm font-medium text-muted-foreground">Impressões de publicidade</h4>
    {q.isLoading ? <Skeleton className="mt-2 h-8 w-32" /> : <div className="mt-2 flex flex-wrap items-center gap-3"><p className="text-2xl font-semibold tabular-nums">{a.total == null || q.isError ? 'Sem dado' : num(a.total)}</p><DeltaCapsula delta={delta} /></div>}
    <p className="mt-2 text-xs text-muted-foreground">Product Ads · {a.cobertura}/{a.dias} dias medidos{a.cobertura < a.dias ? ' · período parcial' : ''}</p>
    <p className="mt-1 text-xs text-muted-foreground">{comparavel ? `Comparação com os ${anterior.length} dias anteriores.` : 'Comparação anterior indisponível sem cobertura completa.'} Impressões de Ads não são as impressões totais da loja nem visitas.</p>
    {q.isError && <p role="alert" className="mt-2 text-xs text-destructive">Leitura de impressões indisponível.</p>}
  </section>;
}