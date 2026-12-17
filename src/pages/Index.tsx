import TopoNav from "@/p27/TopoNav";
import VisaoGeral from "@/p27/VisaoGeral";
import { abrirSellerNoMeli, linkLoja } from "@/lib/sellerLink";
import AguiaLogo from "@/components/aura/AguiaLogo";
import { RESUMO_CATALOGO_OEMSZ } from "@/config/visualTeste";
import MarcaEcom from "@/components/MarcaEcom";
import { useState, useMemo, useEffect, useCallback, useRef, lazy, Suspense, startTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ExternalLink, LayoutDashboard, DollarSign, Swords, Truck, Loader2, Settings, LogOut, Shield, HeartPulse, Gift, Video, KeyRound, TrendingUp, Sun, Moon, Store, Menu, MessageCircleQuestion, Search, Megaphone } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import NewBadge from "@/components/ui/NewBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { type DateRange } from "react-day-picker";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SecaoHeader from "@/components/dashboard/SecaoHeader";
import AvisoSemOperacao from "@/components/dashboard/AvisoSemOperacao";

import GranularityToggle, { type Granularity } from "@/components/dashboard/GranularityToggle";
import { formatarPeriodoBr } from "@/lib/periodoResumo";
import { lerPeriodoSalvo, salvarPeriodo } from "@/lib/periodoSalvo";
import { lerPaletaAlquimia, salvarPaletaAlquimia } from "@/lib/paletaAlquimia";
import { Switch } from "@/components/ui/switch";
import { briefingPeriodo } from "@/lib/briefingPeriodo";
import { ABA_ALIAS, getSubanalise } from "@/config/sellerTabs";
import { SECAO_PERMISSAO, subanalisesDoNivel } from '@/lib/permissoes';
import { usePermissoes } from '@/hooks/usePermissoes';
import GuardaPermissao from '@/components/GuardaPermissao';
import { useListingsQuality } from "@/hooks/useListingsQuality";
import { useEligibility } from "@/hooks/useEligibility";
import { useLiveListingsCount } from "@/hooks/useLiveListingsCount";
import { qualidadeDerivada } from "@/lib/qualidadeDerivada";
import { useSellers, useSellerKpis } from "@/hooks/useSellerData";
import { useAuth } from "@/hooks/useAuth";
import { useContasMl, useSouConsultor } from "@/lib/mlFuncoes";
import { useMyAccess } from "@/hooks/useMyAccess";
import { sellers as mockSellers, sellerKPIs as mockSellerKPIs } from "@/data/mockData";
import { Skeleton } from "@/components/ui/skeleton";
import { aggregateKpisByMonth } from "@/utils/aggregateByMonth";
import { aggregateKpisByQuarter } from "@/utils/aggregateByQuarter";
import { useSellerDailyKpis } from "@/hooks/useSellerDailyData";
import { useMeliCampaigns } from "@/hooks/useMeliCampaigns";
import { useVerticalBenchmark } from "@/hooks/useVerticalBenchmark";
import { useJuniorMode } from "@/hooks/useJuniorMode";
import { JuniorActionBanner } from "@/components/ui/JuniorActionBanner";
import { useCarteiraConsolidado } from "@/hooks/useCarteiraConsolidado";
import { useTheme } from "@/hooks/useTheme";
import { NovidadesPrompt } from "@/components/novidades/novidades";
import PainelSidebar from "@/components/dashboard/PainelSidebar";
import { useSellerRiskPanel } from "@/hooks/useSellerRiskPanel";
import { sinalizarSelecaoCarregamento } from '@/components/chuva/selecaoCarregamento';
import { useModoPainel } from '@/hooks/useModoPainel';
import { paginaDidatica } from '@/config/arvoreAcessos';
import { FiltroPainelContext, filtrarPeriodoLoja } from '@/lib/filtroPainel';

const CarteiraNaSecao = lazy(() => import("@/components/carteira/deepdive/CarteiraNaSecao"));
const MlAoVivo = lazy(() => import("@/components/ml/MlAoVivo"));
const CompetitivenessPanel = lazy(() => import("@/components/dashboard/CompetitivenessPanel"));
const BuscaConcorrentes = lazy(() => import("@/components/dashboard/BuscaConcorrentes"));
const LogisticsPanel = lazy(() => import("@/components/dashboard/LogisticsPanel"));
const FlexDesempenho = lazy(() => import("@/components/dashboard/FlexDesempenho"));
const UpliftFullPanel = lazy(() => import("@/components/seller/UpliftFullPanel"));
const StockoutRiskPanel = lazy(() => import("@/components/dashboard/StockoutRiskPanel"));
const QualityRadarPanel = lazy(() => import("@/components/dashboard/QualityRadarPanel"));
const CriticalListingsTable = lazy(() => import("@/components/dashboard/CriticalListingsTable"));
const OpportunitiesPanel = lazy(() => import("@/components/dashboard/OpportunitiesPanel"));
const CampanhasDesempenho = lazy(() => import("@/components/dashboard/CampanhasDesempenho"));
const CampanhasCofinanciadasPanel = lazy(() => import("@/components/seller/CampanhasCofinanciadasPanel").then(module => ({ default: module.CampanhasCofinanciadasPanel })));
const ClipsAudiencePanel = lazy(() => import("@/components/dashboard/ClipsAudiencePanel"));
const ConversaoPorMLBPanel = lazy(() => import("@/components/dashboard/ConversaoPorMLBPanel"));
const VisaoGeralSecao = lazy(() => import("@/components/dashboard/VisaoGeralSecao"));
const PerfilReputacao = lazy(() => import("@/components/dashboard/PerfilReputacao"));
const ProdutosMaisVendidos = lazy(() => import("@/components/dashboard/ProdutosMaisVendidos"));
const EstudoReputacao = lazy(() => import("@/components/dashboard/EstudoReputacao"));
const CsvUploadModal = lazy(() => import("@/components/dashboard/CsvUploadModal"));
const QualityKpiCards = lazy(() => import("@/components/dashboard/QualityKpiCards"));
const QualityIndexPanel = lazy(() => import("@/components/dashboard/QualityIndexPanel"));
const QualityIndexPanelV2 = lazy(() => import("@/components/seller/QualityIndexPanel"));
const PlanoAcaoAnuncioPanel = lazy(() => import("@/components/seller/PlanoAcaoAnuncioPanel"));
const CorrelacaoPanel = lazy(() => import("@/components/seller/CorrelacaoPanel"));
const PublicidadePanel = lazy(() => import("@/components/seller/PublicidadePanel"));
const SellerRiskPanel = lazy(() => import("@/components/dashboard/risk/SellerRiskPanel").then(module => ({ default: module.SellerRiskPanel })));
const PockPanel = lazy(() => import("@/components/pock/PockPanel"));
const VerticalCarteirasTabela = lazy(() => import("@/components/pock/VerticalCarteirasTabela"));
const MetasPanel = lazy(() => import("@/components/dashboard/MetasPanel"));
const ResumoLojaApi = lazy(() => import("@/components/ml/ResumoLojaApi"));
const CampanhasAtribuicaoApi = lazy(() => import("@/components/ml/CampanhasAtribuicaoApi"));
const PromocoesResultados = lazy(() => import("@/components/ml/PromocoesResultados"));
const ResumoSinergiaCorrelacoes = lazy(() => import("@/components/ml/SinergiaPublicidade"));
const FullProdutosApi = lazy(() => import("@/components/pock/FullProdutosApi"));
const MetricasNegocioDidatico = lazy(() => import("@/components/dashboard/MetricasNegocioDidatico"));

/* ------------------------------------------------------------------ */
/*  Helpers — timezone-safe date parsing                               */
/* ------------------------------------------------------------------ */
function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const Index = () => {
  const { user, isAdmin, isGerente, isGestorLoja, signOut } = useAuth();
  // Modos Didático/Avançado suspensos a pedido de Samir (10/11/2026): painel completo sempre, sem alternador.
  useModoPainel(user?.id);
  const didatico = false;
  const { pode, data: permissoes } = usePermissoes();
  const souConsultor = useSouConsultor(user?.id);
  const contasMl = useContasMl();
  const { allowedSellers } = useMyAccess();
  // Piloto: consultores com acesso ao cliente MEGAJU também enxergam a rede consolidada.
  const temRedePiloto = allowedSellers.some((s) => /megaju/i.test(s.nickname));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedSeller, setSelectedSeller] = useState<string>("");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [searchParams, setSearchParams] = useSearchParams();
  const abaRaw = searchParams.get("aba") || "efficiency";
  const activeTab = ABA_ALIAS[abaRaw] ?? abaRaw;
  useEffect(() => {
    if (!permissoes || pode(`${SECAO_PERMISSAO[activeTab] ?? 'resumo'}.visualizar`)) return;
    const primeira = Object.entries(SECAO_PERMISSAO).find(([, p]) => pode(`${p}.visualizar`));
    if (primeira) { const next = new URLSearchParams(searchParams); next.set('aba', primeira[0]); setSearchParams(next, { replace: true }); }
  }, [activeTab, permissoes, searchParams, setSearchParams]);
  const [menuAberto, setMenuAberto] = useState(false);
  const limiteNivel = subanalisesDoNivel(permissoes?.permissoes, permissoes?.master);
  const subaPedida = searchParams.get("subaba");
  const subanalise = getSubanalise(activeTab, limiteNivel?.[activeTab] && !limiteNivel[activeTab].includes(subaPedida ?? "") ? limiteNivel[activeTab][0] : subaPedida);
  const pagina = subanalise?.id;
  const selecionarSubanalise = (secao: string, id: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("aba", secao);
    next.set("subaba", id);
    setSearchParams(next, { replace: true });
  };
  const setActiveTab = useCallback(
    (tab: string) => {
      const next = new URLSearchParams(searchParams);
      next.set("aba", ABA_ALIAS[tab] ?? tab);
      next.delete("subaba");
      startTransition(() => setSearchParams(next, { replace: true }));
    },
    [searchParams, setSearchParams],
  );
  // Links antigos ?aba=executive → Visão geral unificada
  useEffect(() => {
    if (abaRaw in ABA_ALIAS && ABA_ALIAS[abaRaw] !== abaRaw) {
      const next = new URLSearchParams(searchParams);
      next.set("aba", ABA_ALIAS[abaRaw]);
      setSearchParams(next, { replace: true });
    }
  }, [abaRaw, searchParams, setSearchParams]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [paletaAlquimia, setPaletaAlquimia] = useState<boolean>(() => lerPaletaAlquimia(user?.id));
  useEffect(() => { setPaletaAlquimia(lerPaletaAlquimia(user?.id)); }, [user?.id]);
  const alternarPaletaAlquimia = (v: boolean) => { setPaletaAlquimia(v); salvarPaletaAlquimia(user?.id, v); };
  const [granularity, setGranularity] = useState<Granularity>(() => (lerPeriodoSalvo(user?.id)?.granularidade as Granularity) ?? "consolidated");
  const [activePeriod, setActivePeriod] = useState<string>(() => lerPeriodoSalvo(user?.id)?.periodo ?? "q1");
  const periodoRestaurado = useRef<string | null>(null);
  useEffect(() => {
    if (!user?.id || periodoRestaurado.current === user.id) return;
    periodoRestaurado.current = user.id;
    const salvo = lerPeriodoSalvo(user.id);
    if (salvo) { setActivePeriod(salvo.periodo); setGranularity(salvo.granularidade as Granularity); }
  }, [user?.id]);
  useEffect(() => {
    if (user?.id && periodoRestaurado.current === user.id) salvarPeriodo(user.id, { periodo: activePeriod, granularidade: granularity });
  }, [user?.id, activePeriod, granularity]);
  // Sem loja selecionada = leitura consolidada da carteira

  // Handle period changes from DashboardHeader
  const handlePeriodChange = useCallback((period: string) => {
    if (period !== activePeriod) sinalizarSelecaoCarregamento();
    setActivePeriod(period);
    const useConsolidated = period === "all" || period === "custom";
    setGranularity(useConsolidated ? "consolidated" : "daily");
    // Seleções vindas do calendário já trazem o intervalo — não limpar.
    if (!period.startsWith("custom")) setDateRange(undefined);
  }, [activePeriod]);


  // Clear date range and cache when granularity changes
  const handleGranularityChange = useCallback((val: Granularity) => {
    if (val !== granularity) sinalizarSelecaoCarregamento();
    setGranularity(val);
    setDateRange(undefined);
  }, [granularity]);

  const { data: dbSellers, isLoading: loadingSellers, isFetched: sellersFetched, isSuccess: sellersSuccess, isFetching: fetchingSellers } = useSellers();

  const hasRealData = sellersFetched && dbSellers && dbSellers.length > 0;

  const sellers = useMemo(() => {
    if (!sellersFetched) return [];
    if (hasRealData && dbSellers) return dbSellers.map((s) => ({
      id: s.id,
      nickname: s.nickname,
      custId: s.custId,
      cluster: s.cluster,
      subCluster: s.subCluster,
      state: s.state
    }));
    if (isAdmin) return mockSellers;
    return [];
  }, [hasRealData, dbSellers, sellersFetched, isAdmin]);

  useEffect(() => {
    if (sellersSuccess && !fetchingSellers && sellers.length === 0 && !isAdmin) {
      navigate("/no-access", { replace: true });
    }
  }, [sellersSuccess, fetchingSellers, sellers.length, isAdmin, navigate]);

  // When seller changes, reset date range so it re-anchors to the new dataset
  const handleSellerChange = useCallback((id: string) => {
    if (id !== selectedSeller) sinalizarSelecaoCarregamento();
    setSelectedSeller(id);
    setDateRange(undefined); // Reset → will be re-anchored by effect below
    if (id !== selectedSeller && hasRealData && (!id || sellers.some((seller) => seller.id === id))) {
      window.__lovableEvents?.track?.("project.seller_selection_changed", {
        source_view: "dashboard",
        seller_scope: id ? "single_store" : "portfolio",
      });
    }
    if (id && id !== selectedSeller && hasRealData && sellers.some((seller) => seller.id === id)) {
      window.__lovableEvents?.track?.("project.seller_analysis_opened", {
        analysis_level: "store",
        source: "dashboard",
        seller_scope: "single_store",
      });
    }
  }, [selectedSeller, hasRealData, sellers]);

  // Links vindos de Anúncios só selecionam lojas ainda autorizadas.
  useEffect(() => {
    const cust = searchParams.get("loja");
    if (!cust || !hasRealData) return;
    const seller = sellers.find(s => String(s.custId) === cust);
    if (seller && seller.id !== selectedSeller) handleSellerChange(seller.id);
    const next = new URLSearchParams(searchParams);
    next.delete("loja");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, hasRealData, sellers, selectedSeller, handleSellerChange]);

  // Persist selected seller globally so other pages (e.g. Projeção de Crescimento) can sync
  useEffect(() => {
    if (!selectedSeller) return;
    try {
      localStorage.setItem("selected_seller_id", selectedSeller);
      window.dispatchEvent(new CustomEvent("selected-seller-change", { detail: selectedSeller }));
    } catch {}
  }, [selectedSeller]);

  // Se a loja selecionada sair do escopo, volta para o consolidado (nunca escolhe uma loja arbitrária)
  useEffect(() => {
    if (selectedSeller && sellers.length > 0 && !sellers.find((s) => s.id === selectedSeller)) {
      setSelectedSeller("");
    }
  }, [sellers, selectedSeller]);

  const isConsolidado = !selectedSeller;
  const { data: carteira, isLoading: loadingCarteira } = useCarteiraConsolidado(
    sellers,
    Boolean(hasRealData && isConsolidado),
  );

  const { data: dbKpis, isLoading: loadingKpis } = useSellerKpis(
    hasRealData ? selectedSeller : undefined
  );

  // Always fetch daily data — needed for 7D/15D/30D periods
  const { data: dbDailyKpis, isLoading: loadingDailyKpis } = useSellerDailyKpis(
    hasRealData ? selectedSeller : undefined,
    true
  );

  const { data: listingsQuality } = useListingsQuality(
    hasRealData && !didatico ? selectedSeller : undefined
  );

  const { data: eligibilityItems } = useEligibility(
    hasRealData && !didatico ? selectedSeller : undefined
  );

  const { data: liveListingsCount } = useLiveListingsCount(
    hasRealData && !didatico ? selectedSeller : undefined
  );

  // Fetch campaign data for selected seller
  const sellerIdsForCampaign = useMemo(() => selectedSeller && !didatico ? [selectedSeller] : [], [selectedSeller, didatico]);
  const { campaigns: sellerCampaigns } = useMeliCampaigns(sellerIdsForCampaign);
  const currentCampaign = sellerCampaigns[selectedSeller] || null;

  // Vertical benchmark for Ads panel
  const { benchmark: verticalBenchmark } = useVerticalBenchmark(currentCampaign);

  // ALL kpis (unfiltered) — monthly source for consolidated view
  const allKpisMonthly: any[] = useMemo(() => {
    if (isConsolidado) return carteira?.kpis || [];
    if (hasRealData) return dbKpis || [];
    return mockSellerKPIs[selectedSeller] || [];
  }, [hasRealData, dbKpis, selectedSeller, isConsolidado, carteira]);

  // Daily kpis from dedicated daily table
  const allKpisDaily: any[] = useMemo(() => {
    if (isConsolidado) return [];
    if (hasRealData) return dbDailyKpis || [];
    return [];
  }, [hasRealData, dbDailyKpis, isConsolidado]);

  const calendarKpis = useMemo(() => [...allKpisMonthly, ...allKpisDaily], [allKpisMonthly, allKpisDaily]);

  // Quarter periods and "all" use consolidated (monthly) data
  const isDailyPeriod = !activePeriod.startsWith("q") && activePeriod !== "all" && activePeriod !== "custom";
  const allKpis: any[] = useMemo(() => {
    return isDailyPeriod ? allKpisDaily : allKpisMonthly;
  }, [isDailyPeriod, allKpisDaily, allKpisMonthly]);

  // Compute anchor (max date) and min date from ALL data
  const { anchorDate, minDate, anchorStr, minStr } = useMemo(() => {
    const dates = allKpis
      .map((k: any) => k.date)
      .filter(Boolean)
      .sort();
    if (dates.length === 0) {
      return {
        anchorDate: new Date(),
        minDate: new Date("2020-01-01"),
        anchorStr: formatDateString(new Date()),
        minStr: "2020-01-01",
      };
    }
    const uniqueDates = [...new Set(dates)].sort() as string[];
    const maxStr = uniqueDates[uniqueDates.length - 1];
    const minStr = uniqueDates[0];
    return {
      anchorDate: parseLocalDate(maxStr),
      minDate: parseLocalDate(minStr),
      anchorStr: maxStr,
      minStr,
    };
  }, [allKpis]);

  // Auto-anchor dateRange on first load / seller change
  // Guarda de qual loja/base veio o último intervalo automático, para refazê-lo quando os dados da loja nova chegarem.
  const ancoraAuto = useRef<{ chave: string; range: DateRange } | null>(null);
  useEffect(() => {
    const chave = `${selectedSeller}|${granularity}|${minStr}|${anchorStr}|${activePeriod}`;
    const eraAuto = !!dateRange && ancoraAuto.current?.range === dateRange;
    if (allKpis.length > 0 && (!dateRange || (eraAuto && ancoraAuto.current?.chave !== chave))) {
      // Mantém o período escolhido (7, 15, 30 dias) ao abrir ou trocar de loja.
      const n = Number(activePeriod);
      if (n > 0) {
        const from = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - (n - 1));
        const r = { from: from < minDate ? minDate : from, to: anchorDate };
        ancoraAuto.current = { chave, range: r };
        setDateRange(r);
      } else {
        const r = { from: minDate, to: anchorDate };
        ancoraAuto.current = { chave, range: r };
        setDateRange(r);
      }
    }
  }, [allKpis, dateRange, minDate, anchorDate, minStr, anchorStr, activePeriod, selectedSeller, granularity]);

  // FILTERED kpis — used by all panels
  const filtroPainel = useMemo(() => ({
    sellerId: selectedSeller,
    custId: sellers.find(s => s.id === selectedSeller)?.custId,
    inicio: dateRange?.from ? formatDateString(dateRange.from) : undefined,
    fim: dateRange?.from ? formatDateString(dateRange.to ?? dateRange.from) : undefined,
  }), [selectedSeller, sellers, dateRange]);
  const mensalSelecionado = useMemo(() => filtrarPeriodoLoja(allKpisMonthly, filtroPainel), [allKpisMonthly, filtroPainel]);
  const filteredKpis: any[] = useMemo(() => {
    return filtrarPeriodoLoja(allKpis, filtroPainel);
  }, [allKpis, filtroPainel]);

  // Apply aggregation: quarter filters show monthly data, "all" passes raw monthly data
  // (QuarterlyPerformanceChart handles its own quarterly aggregation internally)
  const displayKpis: any[] = useMemo(() => {
    if (isDailyPeriod) {
      return filteredKpis; // raw daily rows
    }
    // Q1-Q4 and "all": pass monthly rows as-is (no pre-aggregation)
    return filteredKpis;
  }, [filteredKpis, isDailyPeriod]);

  /** Resumo Growth: sempre grão diário no mesmo intervalo do calendário (evita S1 diário × S3/S4 mensal). */
  const resumoDiario: any[] = useMemo(() => {
    return filtrarPeriodoLoja(allKpisDaily, filtroPainel);
  }, [allKpisDaily, filtroPainel]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["sellers"] });
    await queryClient.invalidateQueries({ queryKey: ["seller-kpis", selectedSeller] });
    await queryClient.invalidateQueries({ queryKey: ["seller-kpis-daily", selectedSeller] });
    setIsRefreshing(false);
  }, [queryClient, selectedSeller]);

  // Map seller UUID -> custId for external links
  const sellerCustIdMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of sellers) map[s.id] = s.custId;
    return map;
  }, [sellers]);

  const isLoading =
    !sellersFetched ||
    (hasRealData && !isConsolidado && (loadingKpis || loadingDailyKpis));

  // Indicadores agregados para o Guia do Consultor (junior banners)
  const dadosJunior = useMemo(() => {
    const latest = [...displayKpis].sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))[0] || {};
    // TACOS canônico: Σ inv_pads / Σ tgmv_lc (não gmv_lc)
    const totalGmv = displayKpis.reduce((s: number, k: any) => s + (Number(k?.tgmv) || Number(k?.revenue) || 0), 0);
    const totalAds = displayKpis.reduce((s: number, k: any) => s + (Number(k?.adsInvestment) || 0), 0);
    const tacos = totalGmv > 0 ? (totalAds / totalGmv) * 100 : 0;
    const itensSemOptin = (eligibilityItems || []).filter((it: any) => it?.elegivel && !it?.optin).length;
    const gapDescontoMedio = (eligibilityItems || []).reduce((s: number, it: any) => {
      const gap = Number(it?.gapDesconto) || Math.max(0, (Number(it?.descontoSugerido) || 0) - (Number(it?.descontoAplicado) || 0));
      return s + (gap > 0 ? gap : 0);
    }, 0) / Math.max(1, (eligibilityItems || []).length);
    return {
      shareFullPct: Number(latest?.shareFullPct) || 0,
      shareFlexPct: Number(latest?.shareFlexPct) || 0,
      pontuacaoIpi: Number(latest?.pontuacaoIpi) || 0,
      scoreCdp: Number(latest?.cdpTgmv) > 0 ? 36 : 0,
      scoreCaracteristica: Number(latest?.scoreCaracteristica) || 0,
      taxaAtrasos: Number(latest?.taxaAtrasos) || Number(latest?.repDelayedHtRate) || 0,
      taxaReclamacoes: Number(latest?.taxaReclamacoes) || Number(latest?.repClaimsRate) || 0,
      taxaCancelamentos: Number(latest?.taxaCancelamentos) || Number(latest?.repCancellationsRate) || 0,
      nivelReputacao: String(latest?.nivelReputacao || latest?.repLevel || ""),
      gmvTrend: 0,
      corrAdsGmv: 0,
      tacos,
      itensSemOptin,
      gapDescontoMedio,
    };
  }, [displayKpis, eligibilityItems]);

  // Contagem de alertas de alta severidade para o badge da navegação lateral
  const { data: riskPanel } = useSellerRiskPanel(!didatico);
  const alertasAtivos = riskPanel?.totals?.alta ?? 0;

  // Active date range debug label
  const dateDebugLabel = useMemo(() => {
    if (!dateRange?.from) return null;
    const fromStr = formatDateString(dateRange.from);
    const toStr = formatDateString(dateRange.to || dateRange.from);
    return formatarPeriodoBr(fromStr, toStr);
  }, [dateRange]);

  // Turbo: seções já abertas ficam guardadas (ocultas) até mudar loja, período ou granularidade.
  const chaveVisitadas = `${selectedSeller}-${granularity}-${dateRange?.from?.getTime()}-${dateRange?.to?.getTime()}`;
  // Cada aba guarda a última subanálise aberta: abas ocultas continuam montadas na própria subanálise,
  // sem depender da subanálise da aba ativa (senão desmontavam e buscavam tudo de novo ao voltar).
  const visitadasRef = useRef<{ chave: string; abas: Map<string, string | undefined> }>({ chave: chaveVisitadas, abas: new Map() });
  if (visitadasRef.current.chave !== chaveVisitadas) visitadasRef.current = { chave: chaveVisitadas, abas: new Map() };
  visitadasRef.current.abas.set(activeTab, pagina);
  const visitadas = visitadasRef.current.abas;
  const paginaDe = (aba: string) => (aba === activeTab ? pagina : visitadas.get(aba));

  return (
    <FiltroPainelContext.Provider value={filtroPainel}>
    <div className="panel-workspace min-h-screen">
      <div className="panel-container relative z-10 max-w-[1760px] mx-auto px-3 sm:px-5 xl:px-6 py-4 sm:py-6 space-y-4">
        <motion.header initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="panel-topbar px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <AguiaLogo className="h-9 w-9 sm:h-10 sm:w-10 shrink-0" />
            <div className="w-1.5 h-7 sm:w-2 sm:h-8 rounded-full bg-primary shrink-0" />
            <div className="min-w-0">
              <MarcaEcom compact />
              {sellersFetched && !hasRealData && isAdmin && (
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">
                  <span className="text-warning">● Dados de demonstração</span>
                </p>
              )}
            </div>
          </div>
            {!didatico && (
              <TopoNav
                consultantAccess={souConsultor}
                redeAccess={isAdmin || isGerente || isGestorLoja || temRedePiloto}
                custId={sellerCustIdMap[selectedSeller]}
                contaId={contasMl.data?.find(c => String(c.ml_user_id) === sellerCustIdMap[selectedSeller])?.id}
                ativa={activeTab}
                subativa={pagina}
                onSubChange={selecionarSubanalise}
                onChange={setActiveTab}
                alertas={alertasAtivos}
              />
            )}
          <div className="flex flex-1 items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            {selectedSeller && (
              <Button variant="ghost" size="sm" type="button" onClick={() => handleSellerChange("")} className="gap-2 px-2 sm:px-3">
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">Carteira</span>
              </Button>
            )}
              {sellerCustIdMap[selectedSeller] && (
                <a className="p27-loja-oficial" href={linkLoja(sellers.find(s => s.id === selectedSeller)?.nickname, sellerCustIdMap[selectedSeller])} target="_blank" rel="noopener noreferrer" aria-label="Abrir loja oficial no Mercado Livre" onClick={(e) => { e.preventDefault(); void abrirSellerNoMeli(Number(sellerCustIdMap[selectedSeller]), sellers.find(s => s.id === selectedSeller)?.nickname); }}>
                  <span className="hidden sm:inline">Abrir loja oficial</span><ExternalLink aria-hidden="true" className="h-4 w-4" />
                </a>
              )}
            {(isAdmin || isGerente) &&
              <Button variant="outline" size="sm" onClick={() => navigate("/admin")} className="gap-2 px-2 sm:px-3">
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">{isGerente && !isAdmin ? "Carteiras" : "Admin"}</span>
              </Button>
            }
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2 px-2 sm:px-3 ml-auto sm:ml-2">
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Sair</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Encerrar sessão?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Você será desconectado e precisará entrar novamente para acessar o painel.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={signOut}>Sair</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </motion.header>

        {isLoading &&
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-neon-blue" />
            <span className="ml-2 text-sm text-muted-foreground">Carregando dados...</span>
          </div>
        }

        {!isLoading && sellers.length > 0 &&
          <>
            <DashboardHeader
              sellers={sellers}
              selectedSeller={selectedSeller}
              onSellerChange={handleSellerChange}
              dateRange={dateRange}
              onDateRangeChange={range => { if (range?.from?.getTime() !== dateRange?.from?.getTime() || range?.to?.getTime() !== dateRange?.to?.getTime()) sinalizarSelecaoCarregamento(); setDateRange(range); }}
              allKpis={allKpis}
              calendarKpis={calendarKpis}
              filteredKpis={filteredKpis}
              onRefresh={handleRefresh}
              isRefreshing={isRefreshing}
              onPeriodChange={handlePeriodChange}
              dailyDisponivel={!isConsolidado && hasRealData}
            />
            {didatico ? <div className="flex items-start gap-0 lg:gap-4 isolate">
              <div className="panel-content relative z-0 flex-1 min-w-0 space-y-4">
                <GuardaPermissao permissao="resumo.visualizar"><MetricasNegocioDidatico pagina={paginaDidatica(searchParams.get('subaba'))} custId={sellerCustIdMap[selectedSeller]} mensal={allKpisMonthly} inicio={dateRange?.from ? formatDateString(dateRange.from) : undefined} fim={dateRange?.to ? formatDateString(dateRange.to) : undefined} /></GuardaPermissao>
              </div>
            </div> : <Tabs value={activeTab} onValueChange={setActiveTab} className="p27-abas w-full">
              <div className="flex items-start gap-0 lg:gap-4 isolate">
                <PainelSidebar
                  consultantAccess={souConsultor}
                  redeAccess={isAdmin || isGerente || isGestorLoja || temRedePiloto}
                  custId={sellerCustIdMap[selectedSeller]}
                  contaId={contasMl.data?.find(c => String(c.ml_user_id) === sellerCustIdMap[selectedSeller])?.id}
                  sellerScope={selectedSeller ? "single_store" : "portfolio"}
                  ativa={activeTab}
                  subativa={pagina}
                  onSubChange={selecionarSubanalise}
                  onChange={setActiveTab}
                  alertas={alertasAtivos}
                  mobileAberto={menuAberto}
                  onMobileChange={setMenuAberto}
                />
                <div className="panel-content relative z-0 flex-1 min-w-0 space-y-4">
                  <SecaoHeader
                    ativa={activeTab}
                    subTitulo={subanalise?.label}
                    loja={sellers.find((s) => s.id === selectedSeller)?.nickname ?? null}
                    contexto={dateDebugLabel}
                    custId={selectedSeller && sellerCustIdMap[selectedSeller] ? Number(sellerCustIdMap[selectedSeller]) : null}
                    resumo={activeTab === "efficiency" && !isConsolidado && dateRange?.from
                      ? briefingPeriodo(allKpisDaily as any, formatDateString(dateRange.from), formatDateString(dateRange.to ?? dateRange.from))
                      : null}
                  />
                  <AvisoSemOperacao
                    kpis={displayKpis}
                    nickname={sellers.find((s) => s.id === selectedSeller)?.nickname ?? null}
                    contexto={dateDebugLabel}
                  />

                  <div className="lg:hidden mb-3">
                    <Button variant="outline" size="sm" className="gap-2" onClick={() => setMenuAberto(true)}>
                      <Menu className="w-4 h-4" />
                      <span>Seções</span>
                    </Button>
                  </div>
              <GuardaPermissao permissao={`${SECAO_PERMISSAO[activeTab] ?? 'resumo'}.visualizar`}><Suspense fallback={<div role="status" aria-label="Carregando análise" className="flex justify-center py-12"><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-primary" /></div>}><div key={chaveVisitadas} className="mt-0">
                  <TabsContent value="efficiency" forceMount={visitadas.has("efficiency") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("efficiency") === "geral" && (
                      <div className="flex justify-end">
                        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                          <Switch checked={paletaAlquimia} onCheckedChange={alternarPaletaAlquimia} aria-label="Paleta Alquimia" />
                          Paleta Alquimia
                        </label>
                      </div>
                    )}
                    <NovidadesPrompt />
                    <JuniorActionBanner abaId="efficiency" dados={dadosJunior} />
                    {paginaDe("efficiency") === "geral" && selectedSeller && <PerfilReputacao seller={sellers.find(s => s.id === selectedSeller)} repLevel={[...displayKpis].sort((a,b) => b.date.localeCompare(a.date))[0]?.repLevel} />}
                    {(() => {
                      const completo = (
                    <div className={RESUMO_CATALOGO_OEMSZ ? "resumo-compacto resumo-catalogo-oemsz" : "resumo-compacto"}><ResumoLojaApi pagina={paginaDe("efficiency")} custId={sellerCustIdMap[selectedSeller]} historico={
                      <>
                        {isConsolidado && <CarteiraNaSecao secao="efficiency" />}
                        {!isConsolidado && (() => {
                          const de = dateRange?.from ? formatDateString(dateRange.from) : undefined;
                          const ate = dateRange?.from ? formatDateString(dateRange.to ?? dateRange.from) : undefined;
                          const periodo = de && ate ? formatarPeriodoBr(de, ate) : undefined;
                          const serieGmv = (allKpisDaily.length ? allKpisDaily : allKpisMonthly).map((k: any) => ({
                            date: String(k.date || "").slice(0, 10),
                            gmv: Number(k.gmv ?? k.revenue ?? 0),
                          }));
                          return (
                            <VisaoGeralSecao
                              pagina={paginaDe("efficiency")}
                              diario={resumoDiario as any}
                              de={de}
                              ate={ate}
                              periodo={periodo}
                              listingsQuality={listingsQuality || []}
                              eligibilityItems={eligibilityItems || []}
                              serieGmv={serieGmv}
                              campaign={currentCampaign}
                              benchmark={verticalBenchmark}
                              sellerId={selectedSeller || undefined}
                              dataGranularity={granularity === "daily" ? "daily" : "consolidated"}
                              custId={sellerCustIdMap[selectedSeller]}
                            />
                          );
                        })()}
                      </>
                    } /></div>
                      );
                      return paginaDe("efficiency") !== "analise" ? completo : <VisaoGeral
                        sellerId={selectedSeller || undefined}
                        custId={sellerCustIdMap[selectedSeller]}
                        loja={sellers.find(s => s.id === selectedSeller)}
                        lojasFlex={hasRealData ? sellers : []}
                        kpis={allKpisMonthly}
                        kpisPeriodo={displayKpis}
                        granularidade={granularity}
                        ate={filtroPainel.fim}
                        periodo={filtroPainel.inicio && filtroPainel.fim ? { inicio: filtroPainel.inicio, fim: filtroPainel.fim } : undefined}
                        estoque={eligibilityItems}
                        qualidade={listingsQuality}
                        lojas={carteira?.lojas}
                        onLoja={handleSellerChange}
                        completo={completo}
                      />;
                    })()}
                  </TabsContent>
                  <TabsContent value="pock" forceMount={visitadas.has("pock") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("pock") === "resumo" && <PockPanel
                      sellerId={selectedSeller || undefined}
                      nickname={sellers.find((s) => s.id === selectedSeller)?.nickname}
                      custId={sellerCustIdMap[selectedSeller]}
                      segmento={(sellers.find((s) => s.id === selectedSeller) as any)?.subCluster}
                      programas={(sellers.find((s) => s.id === selectedSeller) as any)?.clusterSeller}
                    />}
                    {paginaDe("pock") === "carteira" && <VerticalCarteirasTabela sellerId={selectedSeller || undefined} />}
                    {paginaDe("pock") === "produtos" && <FullProdutosApi key={selectedSeller} custId={sellerCustIdMap[selectedSeller]} />}
                  </TabsContent>
                  <TabsContent value="competitiveness" forceMount={visitadas.has("competitiveness") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("competitiveness") === "carteira" ? <CarteiraNaSecao secao="competitiveness" /> : paginaDe("competitiveness") === "concorrentes" ? <BuscaConcorrentes /> : <CompetitivenessPanel pagina={paginaDe("competitiveness")} custId={selectedSeller ? sellerCustIdMap[selectedSeller] : undefined} kpis={displayKpis} monthlyKpis={isDailyPeriod ? [] : mensalSelecionado} sellers={sellers.map(s => ({ id: s.id }))} sellerCustIdMap={sellerCustIdMap} listingsQuality={listingsQuality} dataGranularity={granularity} />}
                  </TabsContent>
                  <TabsContent value="publicidade" forceMount={visitadas.has("publicidade") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {isConsolidado ? <CarteiraNaSecao secao="publicidade" /> : <>
                      {paginaDe("publicidade") === "resumo" && <MlAoVivo secao="publicidade" custId={sellerCustIdMap[selectedSeller]} />}
                      {paginaDe("publicidade") === "sinergia" && <ResumoSinergiaCorrelacoes custId={sellerCustIdMap[selectedSeller]} />}
                      {paginaDe("publicidade") === "produtos" && <ProdutosMaisVendidos custId={sellerCustIdMap[selectedSeller]} />}
                      {paginaDe("publicidade") === "historico" && <PublicidadePanel variante="evolucao" diario={resumoDiario} sellerUuid={selectedSeller} custId={sellerCustIdMap[selectedSeller]} fromDate={dateRange?.from ? formatDateString(dateRange.from) : minStr} toDate={dateRange?.to ? formatDateString(dateRange.to) : anchorStr} sellerNickname={sellers.find(s => s.id === selectedSeller)?.nickname} />}
                    </>}
                  </TabsContent>
                  <TabsContent value="logistics" forceMount={visitadas.has("logistics") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("logistics") === "resumo-logistica" && <>
                      {isConsolidado && <CarteiraNaSecao secao="logistics" />}
                      <LogisticsPanel kpis={displayKpis} dataGranularity={granularity} eligibilityItems={eligibilityItems || []} />
                    </>}
                    {paginaDe("logistics") === "envios" && <MlAoVivo secao="logistica" custId={sellerCustIdMap[selectedSeller]} />}
                    {paginaDe("logistics") === "full" && <><UpliftFullPanel custId={sellerCustIdMap[selectedSeller]} /><StockoutRiskPanel sellerId={selectedSeller} custId={sellerCustIdMap[selectedSeller]} /></>}
                    {paginaDe("logistics") === "flex" && <FlexDesempenho lojas={hasRealData ? sellers : []} />}
                  </TabsContent>
                  <TabsContent value="quality" forceMount={visitadas.has("quality") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    <JuniorActionBanner abaId="quality" dados={dadosJunior} />
                    {(() => {
                      const latest: any = [...displayKpis].sort((a: any, b: any) => b.date.localeCompare(a.date))[0] || {};
                      const qd = qualidadeDerivada(displayKpis as any[]);
                      return (
                        <>
                          {/* 1. Índice e indicadores */}
                          {(paginaDe("quality") === "resumo" || paginaDe("quality") === "indicadores") && <QualityIndexPanelV2 custId={sellerCustIdMap[selectedSeller]} sellerUuid={selectedSeller} />}
                          {(paginaDe("quality") === "resumo" || paginaDe("quality") === "indicadores") && <QualityKpiCards
                            scoreCaracteristica={qd.atributos?.valor ?? 0}
                            pontuacaoLlGtin={qd.gtin?.valor ?? 0}
                            scoreOfertaFinal={qd.oferta ?? 0}
                            semDado={{ atributos: !qd.atributos, gtin: !qd.gtin, oferta: qd.oferta == null }}
                            scoreFull={latest.scoreFull || 0}
                            scorePads={latest.scorePads || 0}
                            scoreCdp={latest.cdpTgmv > 0 ? 36 : 0}
                            pontuacaoIpi={latest.pontuacaoIpi || 0}
                            totalLiveListings={liveListingsCount || 0}
                            diasRecentes={resumoDiario as any[]}
                            pctFullPeriodo={Number(latest.pctFull) || 0}
                          />}
                          {/* 2. Evolução e diagnóstico */}
                          {paginaDe("quality") === "analise" && <div className="grid grid-cols-1 gap-5 items-stretch">
                            <QualityIndexPanel kpis={displayKpis} campaign={currentCampaign} allKpis={displayKpis} />
                          </div>}
                          {/* 3. Ação por anúncio */}
                          {paginaDe("quality") === "anuncios" && <><MlAoVivo secao="qualidade" custId={sellerCustIdMap[selectedSeller]} />
                          <PlanoAcaoAnuncioPanel sellerId={selectedSeller} />
                          <ConversaoPorMLBPanel sellerId={selectedSeller} />
                          <CriticalListingsTable listings={listingsQuality || []} /></>}
                        </>
                      );
                    })()}
                  </TabsContent>
                  <TabsContent value="clips" forceMount={visitadas.has("clips") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("clips") === "resumo" && <>{isConsolidado && <CarteiraNaSecao secao="clips" />}
                    <ClipsAudiencePanel kpis={displayKpis} eligibilityItems={eligibilityItems || []} listingsQuality={listingsQuality || []} sellerCustIdMap={sellerCustIdMap} selectedSeller={selectedSeller} dataGranularity={granularity} />
                    </>}
                    {paginaDe("clips") === "qualidade" && !isConsolidado && <QualityRadarPanel kpis={displayKpis} sellerCustIdMap={sellerCustIdMap} />}
                  </TabsContent>
                  <TabsContent value="opportunities" forceMount={visitadas.has("opportunities") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("opportunities") === "resumo" && <>{isConsolidado && <CarteiraNaSecao secao="opportunities" />}
                    <JuniorActionBanner abaId="opportunities" dados={dadosJunior} />
                    <MlAoVivo secao="oportunidades" custId={sellerCustIdMap[selectedSeller]} />
                    <OpportunitiesPanel items={eligibilityItems || []} custId={sellerCustIdMap[selectedSeller]} /></>}
                    {paginaDe("opportunities") === "campanhas" && <><CampanhasAtribuicaoApi key={selectedSeller} custId={sellerCustIdMap[selectedSeller]} />
                    <CampanhasDesempenho items={eligibilityItems || []} /></>}
                    {paginaDe("opportunities") === "cofinanciadas" && <CampanhasCofinanciadasPanel items={eligibilityItems || []} />}
                    {paginaDe("opportunities") === "promocoes" && <PromocoesResultados key={selectedSeller} custId={sellerCustIdMap[selectedSeller]} />}
                  </TabsContent>
                  <TabsContent value="reputation" forceMount={visitadas.has("reputation") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {(paginaDe("reputation") === "resumo" || paginaDe("reputation") === "requisitos") && <PerfilReputacao seller={sellers.find(s => s.id === selectedSeller)} repLevel={[...displayKpis].sort((a,b) => b.date.localeCompare(a.date))[0]?.repLevel} requisitos={paginaDe("reputation") === "requisitos"} kpi={[...displayKpis].sort((a,b) => b.date.localeCompare(a.date))[0]} />}
                    <EstudoReputacao sellerId={selectedSeller || undefined} custId={sellerCustIdMap[selectedSeller]} pagina={paginaDe("reputation")} de={dateRange?.from ? formatDateString(dateRange.from) : undefined} ate={dateRange?.to ? formatDateString(dateRange.to) : undefined} />
                  </TabsContent>
                  <TabsContent value="perguntas" forceMount={visitadas.has("perguntas") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    <MlAoVivo secao="perguntas" custId={sellerCustIdMap[selectedSeller]} />
                    {!sellerCustIdMap[selectedSeller] && (
                      <p className="text-sm text-muted-foreground">Selecione uma loja conectada ao Mercado Livre para ver as perguntas.</p>
                    )}
                  </TabsContent>
                  <TabsContent value="metas" forceMount={visitadas.has("metas") || undefined} className="mt-0 data-[state=inactive]:hidden">
                    <MetasPanel sellerId={selectedSeller} kpis={mensalSelecionado} />
                  </TabsContent>
                  <TabsContent value="correlacoes" forceMount={visitadas.has("correlacoes") || undefined} className="mt-0 space-y-5 data-[state=inactive]:hidden">
                    {paginaDe("correlacoes") === "geral" && <><ResumoSinergiaCorrelacoes custId={sellerCustIdMap[selectedSeller]} /><CorrelacaoPanel kpis={displayKpis} /></>}
                    {paginaDe("correlacoes") === "anuncios" && (selectedSeller ? <GuardaPermissao permissao="qualidade.visualizar"><MlAoVivo key={selectedSeller} secao="qualidade" custId={sellerCustIdMap[selectedSeller]} /></GuardaPermissao> : <p className="text-sm text-muted-foreground">Selecione uma loja para comparar seus anúncios.</p>)}
                    {paginaDe("correlacoes") === "conteudo" && <div className="space-y-4">
                      <p className="text-sm text-muted-foreground">Qualidade, promoções, Full e estoque são sinais observados, não pesos oficiais do ranking.</p>
                      <div className="flex flex-wrap gap-2">
                        {pode("anuncios.visualizar") && <Button variant="outline" onClick={() => navigate(`/anuncios?aba=correlacoes${sellerCustIdMap[selectedSeller] ? `&loja=${encodeURIComponent(sellerCustIdMap[selectedSeller])}` : ""}`)}>Anúncios · Correlações</Button>}
                        {pode("preco.visualizar") && <Button variant="outline" onClick={() => selecionarSubanalise("competitiveness", "concorrentes")}>Preço e concorrentes</Button>}
                        {pode("promocoes.visualizar") && <Button variant="outline" onClick={() => selecionarSubanalise("opportunities", "promocoes")}>Promoções</Button>}
                        {pode("reputacao.visualizar") && <Button variant="outline" onClick={() => selecionarSubanalise("reputation", "requisitos")}>Reputação e autoridade</Button>}
                        {pode("logistica.visualizar") && <Button variant="outline" onClick={() => selecionarSubanalise("logistics", "full")}>Full e estoque</Button>}
                      </div>
                    </div>}
                  </TabsContent>
                  <TabsContent value="alertas-riscos" forceMount={visitadas.has("alertas-riscos") || undefined} className="mt-0 data-[state=inactive]:hidden">
                    {isConsolidado && <CarteiraNaSecao secao="alertas-riscos" />}
                    <SellerRiskPanel />
                  </TabsContent>
                </div>
              </Suspense></GuardaPermissao>
                </div>
              </div>
            </Tabs>}
          </>
        }
      </div>
    </div>
    </FiltroPainelContext.Provider>
  );
};

export default Index;
