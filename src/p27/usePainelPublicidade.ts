import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { useAcaoEmLote } from "@/lib/mlAcoes";
import { useContasMl } from "@/lib/mlFuncoes";
import { resolverContaPublicidade } from "@/lib/contaPublicidade";
import { type CampanhaLinha, type GrupoPainel, type LinhaCampanhaDia, montarPainel, faturamentoAlinhado } from "@/lib/adsAnalise";

export const DIAS_ADS = 30;

/** Mesma leitura da página Publicidade (30 dias), para as subseções de Ads do painel. */
export function usePainelPublicidade(custId?: string) {
  const qc = useQueryClient();
  const contas = useContasMl();
  const conta = custId ? resolverContaPublicidade(contas.data, custId, null) : undefined;
  const contaId = conta?.id ?? "";

  const estado = useQuery({
    queryKey: ["ads-estado", contaId],
    enabled: !!contaId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("ml_ads_estado").select("status, synced_at, metricas_campanha_em").eq("account_id", contaId).maybeSingle();
      if (error) throw error;
      return (data ?? null) as { status: string; synced_at: string } | null;
    },
  });

  const dados = useQuery({
    queryKey: ["p27-ads", contaId],
    enabled: !!contaId && estado.data?.status === "ativo",
    queryFn: async () => {
      const sb = supabase as any;
      const desde = new Date(Date.now() - (2 * DIAS_ADS + 1) * 86_400_000).toISOString().slice(0, 10);
      const [campanhas, serie, grupos, settings, vendas] = await Promise.all([
        fetchAllRows<CampanhaLinha>((de, ate) => sb.from("ml_ads_campaigns")
          .select("campaign_id, name, status, strategy, budget, daily_budget, roas_target, acos_target")
          .eq("account_id", contaId).order("campaign_id").range(de, ate)),
        fetchAllRows<LinhaCampanhaDia>((de, ate) => sb.from("ml_ads_metrics_daily")
          .select("campaign_id, dia, cost, total_amount, clicks, prints, units_quantity")
          .eq("account_id", contaId).eq("nivel", "campanha").gte("dia", desde)
          .order("dia").order("campaign_id").range(de, ate)),
        fetchAllRows<GrupoPainel>((de, ate) => sb.rpc("ml_ads_painel_grupos", { p_account_id: contaId, p_dias: DIAS_ADS }).range(de, ate)),
        sb.from("ml_settings").select("*").eq("account_id", contaId).maybeSingle(),
        sb.from("ml_sync_tema").select("dados, atualizado_em").eq("account_id", contaId).eq("tema", "vendas").maybeSingle(),
      ]);
      const erro = campanhas.error ?? serie.error ?? grupos.error ?? settings.error;
      if (erro) throw erro;
      const hoje = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
      const inicio = new Date(Date.now() - DIAS_ADS * 86_400_000).toISOString().slice(0, 10);
      const linhas = (serie.data as any[]).filter((l) => l.dia >= inicio && l.dia <= hoje);
      const soma = (c: string) => (linhas.length ? linhas.reduce((s, l) => s + (Number(l[c]) || 0), 0) : null);
      const vendasSerie = (vendas.data?.dados as { serie?: { data?: string; faturamento?: unknown }[] } | null)?.serie;
      return {
        painel: montarPainel({ campanhas: campanhas.data, serie: serie.data, grupos: grupos.data, settings: settings.data, faturamento: faturamentoAlinhado(vendasSerie, serie.data, hoje, DIAS_ADS) }, hoje, DIAS_ADS),
        totais: { impressoes: soma("prints"), cliques: soma("clicks"), unidades: soma("units_quantity"), custo: soma("cost") },
        porCampanha: (campanhas.data as any[]).map((c) => {
          const doc = linhas.filter((l) => l.campaign_id === c.campaign_id);
          const s = (k: string) => (doc.length ? doc.reduce((t, l) => t + (Number(l[k]) || 0), 0) : null);
          return { id: c.campaign_id as number, nome: String(c.name ?? c.campaign_id), prints: s("prints"), clicks: s("clicks"), units: s("units_quantity") };
        }),
        faturamentoEm: (vendas.data?.atualizado_em ?? null) as string | null,
      };
    },
  });

  const recarregar = () => {
    qc.invalidateQueries({ queryKey: ["ads-estado", contaId] });
    qc.invalidateQueries({ queryKey: ["p27-ads", contaId] });
  };
  useEffect(() => {
    if (!contaId) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const avisar = () => { clearTimeout(t); t = setTimeout(recarregar, 1500); };
    const canal = supabase
      .channel(`p27_ads_${contaId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ml_ads_campaigns", filter: `account_id=eq.${contaId}` }, avisar)
      .subscribe();
    return () => { clearTimeout(t); supabase.removeChannel(canal); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contaId]);
  const acao = useAcaoEmLote("ml-ads-action", contaId, recarregar);

  return {
    contaId,
    acao,
    dados: dados.data,
    carregando: contas.isLoading || estado.isLoading || dados.isLoading,
    erro: contas.isError || estado.isError || dados.isError,
    semConta: contas.isSuccess && !contaId,
    semLeitura: !!contaId && estado.isSuccess && estado.data?.status !== "ativo",
  };
}
