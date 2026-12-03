import { useState, useMemo, useEffect } from "react";
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { motion } from "framer-motion";
import { useSoundFeedback } from "@/hooks/useSoundFeedback";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { TrendingUp, TrendingDown, GraduationCap, SlidersHorizontal, Store, Check, ChevronsUpDown, Star, RefreshCw, Copy, Calendar as CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { ptBR } from "date-fns/locale";
import { toast } from "@/hooks/use-toast";
import { differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { lerFavoritas, salvarFavoritas, alternarFavorita, ordenarComFavoritas } from "@/lib/lojasFavoritas";
import { type DateRange } from "react-day-picker";
import TooltipInfo from "./TooltipInfo";
import { useJuniorMode } from "@/hooks/useJuniorMode";
import { useSellerKpis } from "@/hooks/useSellerData";
import { useSellerDailyKpis } from "@/hooks/useSellerDailyData";
import type { ModoPainel } from '@/lib/modoPainel';


/* ------------------------------------------------------------------ */
/*  Helpers — timezone-safe date parsing                               */
/* ------------------------------------------------------------------ */
function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function subLocalDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate() - days);
  return result;
}

/** YYYY-MM-DD no fuso local (mesma convenção usada nos KPIs). */
function fmtISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtBR(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}


interface Seller {
  id: string;
  nickname: string;
  custId: string;
  cluster?: string;
  subCluster?: string;
  state?: string;
}

interface KpiLike {
  date?: string;
  gmv: number;
  upliftGmvM1: number;
}

interface DashboardHeaderProps {
  sellers: Seller[];
  selectedSeller: string;
  onSellerChange: (id: string) => void;
  dateRange: DateRange | undefined;
  onDateRangeChange: (range: DateRange | undefined) => void;
  /** ALL kpis (unfiltered) — used for anchor date computation */
  allKpis: KpiLike[];
  /** Filtered kpis — used for display metrics */
  filteredKpis: KpiLike[];
  onRefresh?: () => void;
  isRefreshing?: boolean;
  /** Notify parent of period key changes (7, 15, 30, all, custom) */
  onPeriodChange?: (period: string) => void;
  /** Existe base diária para a seleção atual (falso no consolidado da carteira) */
  dailyDisponivel?: boolean;
  /** Base para o calendário (mensal + diária); padrão = allKpis */
  calendarKpis?: any[];
  modoPainel?: ModoPainel;
  onModoPainelChange?: (modo: ModoPainel) => void;
}

const DashboardHeader = ({
  sellers,
  selectedSeller,
  onSellerChange,
  dateRange,
  onDateRangeChange,
  allKpis,
  filteredKpis,
  onRefresh,
  isRefreshing,
  onPeriodChange,
  dailyDisponivel = true,
  calendarKpis,
  modoPainel,
  onModoPainelChange,
}: DashboardHeaderProps) => {
  const [storeOpen, setStoreOpen] = useState(false);
  const [favoritas, setFavoritas] = useState<string[]>(() => lerFavoritas());
  const alternarFav = (id: string) => setFavoritas((atual) => { const n = alternarFavorita(atual, id); salvarFavoritas(n); return n; });
  const [calOpen, setCalOpen] = useState(false);
  const [activePeriod, setActivePeriod] = useState<string>("");
  // Seleção pendente: loja e período só valem após clicar em "Ir".
  const [pSeller, setPSeller] = useState(selectedSeller);
  useEffect(() => setPSeller(selectedSeller), [selectedSeller]);
  const [pRange, setPRange] = useState<DateRange | undefined>(dateRange);
  const [pPeriod, setPPeriod] = useState<string | null>(null);
  useEffect(() => { if (pPeriod === null) setPRange(dateRange); }, [dateRange]);
  const chaveRange = (r?: DateRange) => (r?.from ? fmtISO(r.from) + (r.to ? fmtISO(r.to) : "") : "");
  const pendente = pSeller !== selectedSeller || pPeriod !== null || chaveRange(pRange) !== chaveRange(dateRange);
  const ir = () => {
    playClick();
    // Loja primeiro: a troca de loja zera o intervalo; o período escolhido é aplicado depois.
    const trocouLoja = pSeller !== selectedSeller;
    if (trocouLoja) onSellerChange(pSeller);
    if (pPeriod !== null) { setActivePeriod(pPeriod); onPeriodChange?.(pPeriod); }
    // Commit the exact dates shown in the selector, including numeric presets.
    onDateRangeChange(pRange);
    setPPeriod(null);
  };
  const [copiedField, setCopiedField] = useState<"nickname" | "custId" | null>(null);

  const { playClick } = useSoundFeedback();
  const { enabled: juniorMode, toggle: toggleJunior } = useJuniorMode();

  // Pending store presets must not borrow the previous store's calendar anchor.
  const outraLoja = !!pSeller && pSeller !== selectedSeller;
  // Escolher a loja só pré-carrega os dados dela em segundo plano; nada muda na tela até "Ir".
  const lojaPreCarga = outraLoja && sellers.some(s => s.id === pSeller) ? pSeller : undefined;
  useSellerKpis(lojaPreCarga);
  useSellerDailyKpis(lojaPreCarga, !!lojaPreCarga);
  const calendarioLoja = useQuery({
    queryKey: ['calendario-loja-pendente', pSeller],
    enabled: outraLoja && sellers.some(s => s.id === pSeller), staleTime: 60000,
    queryFn: async () => {
      const [min, max] = await Promise.all([
        supabase.from('sellers_kpi_daily').select('data').eq('seller_id', pSeller).order('data').limit(1),
        supabase.from('sellers_kpi_daily').select('data').eq('seller_id', pSeller).order('data', { ascending: false }).limit(1),
      ]);
      if (min.error || max.error) throw min.error ?? max.error;
      return [...(min.data ?? []), ...(max.data ?? [])].map(d => ({ date: d.data }));
    },
  });
  const baseCal = outraLoja ? calendarioLoja.data ?? [] : calendarKpis && calendarKpis.length > 0 ? calendarKpis : allKpis;
  const { anchorDate, minDate, availableDays } = useMemo(() => {
    const dates = baseCal.map((k: any) => k.date).filter(Boolean).sort();
    if (dates.length === 0) {
      return { anchorDate: new Date(), minDate: new Date("2020-01-01"), availableDays: 0 };
    }
    const uniqueDates = [...new Set(dates)].sort() as string[];
    const maxStr = uniqueDates[uniqueDates.length - 1];
    const minStr = uniqueDates[0];
    const anchor = parseLocalDate(maxStr);
    const min = parseLocalDate(minStr);
    const days = differenceInDays(anchor, min);
    return { anchorDate: anchor, minDate: min, availableDays: days };
  }, [baseCal]);

  const selectedSellerObj = sellers.find((s) => s.id === pSeller);

  const handleCopy = async (
    e: React.MouseEvent,
    value: string,
    field: "nickname" | "custId",
    label: string,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast({ title: `${label} copiado`, description: value });
      setTimeout(() => setCopiedField((c) => (c === field ? null : c)), 2000);
    } catch {
      toast({ title: "Falha ao copiar", variant: "destructive" });
    }
  };

  // Calculate actual data span from FILTERED kpis for projection
  const rangeDays = useMemo(() => {
    if (filteredKpis.length === 0) return 30;
    const dates = filteredKpis.map((k: any) => k.date).filter(Boolean);
    if (dates.length === 0) return 30;
    const uniqueDates = [...new Set(dates)].sort() as string[];
    const first = parseLocalDate(uniqueDates[0]);
    const last = parseLocalDate(uniqueDates[uniqueDates.length - 1]);
    const diff = differenceInDays(last, first);
    // For single-day selection, use 1 day instead of forcing 30
    return Math.max(diff, 1);
  }, [filteredKpis]);

  const validUplifts = filteredKpis.filter((k) => k.upliftGmvM1 !== 0);
  const avgUplift = validUplifts.length > 0
    ? validUplifts.reduce((s, k) => s + k.upliftGmvM1, 0) / validUplifts.length
    : 0;
  const clampedUplift = Math.max(-0.5, Math.min(2, avgUplift));
  const totalGmv = filteredKpis.reduce((s, k) => s + k.gmv, 0);
  const dailyGmv = rangeDays > 0 ? totalGmv / rangeDays : 0;

  // Sem base de cálculo → exibir "—" em vez de 0,0%
  const temBaseProjecao = validUplifts.length > 0 && totalGmv > 0;

  const projections = [
    { days: 7, value: dailyGmv * 7 * (1 + clampedUplift) },
    { days: 15, value: dailyGmv * 15 * (1 + clampedUplift) },
    { days: 30, value: dailyGmv * 30 * (1 + clampedUplift) },
  ];

  /* ---------------------------------------------------------------- */
  /*  Calendário — dias com dado (auditoria)                           */
  /* ---------------------------------------------------------------- */
  const diasComDado = useMemo(() => {
    const set = new Set<string>();
    for (const k of baseCal as any[]) if (k?.date) set.add(String(k.date).slice(0, 10));
    return set;
  }, [baseCal]);

  /** Registros e dias com dado dentro do intervalo selecionado. */
  const auditoria = useMemo(() => {
    if (!pRange?.from) return { registros: allKpis.length, dias: diasComDado.size, vazio: diasComDado.size === 0 };
    const from = fmtISO(pRange.from);
    const to = fmtISO(pRange.to ?? pRange.from);
    const datas = new Set<string>();
    let registros = 0;
    for (const k of (pSeller === selectedSeller ? allKpis : []) as any[]) {
      const d = k?.date ? String(k.date).slice(0, 10) : "";
      if (d && d >= from && d <= to) {
        registros++;
        datas.add(d);
      }
    }
    return { registros, dias: datas.size, vazio: registros === 0 };
  }, [allKpis, pRange, diasComDado, pSeller, selectedSeller]);

  const aplicarIntervalo = (range: DateRange | undefined) => {
    setPRange(range);
    if (!range?.from) return;
    // A pending store selection already determines the daily basis.
    const key = pSeller ? "custom-diario" : "custom";
    setPPeriod(key);
  };

  const presets = [
    { label: "7D", key: "7", dias: 7 },
    { label: "15D", key: "15", dias: 15 },
    { label: "30D", key: "30", dias: 30 },
    { label: "90D", key: "90", dias: 90 },
  ];

  const aplicarPreset = (p: { key: string; dias: number }) => {
    playClick();
    const from = subLocalDays(anchorDate, p.dias - 1);
    const key = pSeller ? p.key : "custom";
    setPPeriod(key);
    setPRange({ from: from < minDate ? minDate : from, to: anchorDate });
    setCalOpen(false);
  };

  const rotuloIntervalo = useMemo(() => {
    if (!pRange?.from) return "Selecionar período";
    const f = fmtBR(pRange.from);
    const t = pRange.to ? fmtBR(pRange.to) : f;
    return f === t ? f : `${f} — ${t}`;
  }, [pRange]);

  // The parent owns the committed interval; remounting must never reset it.


  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="panel-filterbar space-y-4">

      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 xl:gap-4 w-full min-w-0">
        {/* Left - Store selector + Date */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Store className="w-4 h-4 text-neon-blue" />

            <Popover open={storeOpen} onOpenChange={setStoreOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={storeOpen}
                  className="panel-control w-full sm:w-auto sm:min-w-[300px] sm:max-w-[560px] max-w-full h-auto min-h-10 py-1.5 justify-between border-border bg-card font-normal"
                >
                  {selectedSellerObj ? (
                    <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-left min-w-0">
                      <span className="text-xs text-muted-foreground mr-1">Loja:</span>
                      <span className="font-medium break-all">{selectedSellerObj.nickname}</span>
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label="Copiar nome da loja"
                        title="Copiar nome da loja"
                        onClick={(e) => handleCopy(e, selectedSellerObj.nickname, "nickname", "Loja")}
                        className="inline-flex items-center justify-center h-5 w-5 rounded hover:bg-muted/60 text-muted-foreground hover:text-neon-blue transition-colors"
                      >
                        {copiedField === "nickname" ? (
                          <Check className="w-3 h-3 text-emerald" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </span>
                      <span className="mx-1 text-border">|</span>
                      <span className="text-xs text-muted-foreground mr-1">Cust ID:</span>
                      <span className="text-xs break-all tnum">{selectedSellerObj.custId}</span>
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label="Copiar Cust ID"
                        title="Copiar Cust ID da loja"
                        onClick={(e) => handleCopy(e, selectedSellerObj.custId, "custId", "Cust ID")}
                        className="inline-flex items-center justify-center h-5 w-5 rounded hover:bg-muted/60 text-muted-foreground hover:text-neon-blue transition-colors"
                      >
                        {copiedField === "custId" ? (
                          <Check className="w-3 h-3 text-emerald" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Todas as lojas da sua carteira</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="dropdown-vidro flex w-[460px] max-w-[calc(100vw-24px)] flex-col p-0" align="start">
                <Command
                  className="bg-transparent"
                  filter={(value, search) => {
                    const norm = (s: string) =>
                      s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "");
                    const haystack = norm(value);
                    const needle = norm(search);
                    if (!needle) return 1;
                    return haystack.includes(needle) ? 1 : 0;
                  }}
                >
                  <CommandInput placeholder="Pesquisar por nome ou Cust ID..." className="dropdown-vidro-search" />
                  <CommandList className="dropdown-vidro-scroll flex flex-col py-2">
                    <CommandEmpty>Nenhuma loja encontrada.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="Todas as lojas da sua carteira consolidado"
                        onSelect={() => {
                          setPSeller("");
                          setStoreOpen(false);
                        }}
                        className="dropdown-vidro-item"
                        data-active={!pSeller}
                      >
                        <Check className={cn("h-4 w-4 shrink-0", !pSeller ? "opacity-100" : "opacity-0")} />
                        <span className="min-w-0 break-words">Todas as lojas da sua carteira</span>
                      </CommandItem>
                      {ordenarComFavoritas(sellers, favoritas).map((s) => (
                        <CommandItem
                          key={s.id}
                          value={`${s.nickname} ${s.custId}`}
                          onSelect={() => {
                            setPSeller(s.id);
                            setStoreOpen(false);
                          }}
                          className="dropdown-vidro-item"
                          data-active={pSeller === s.id}
                        >
                          <Check className={cn("h-4 w-4 shrink-0", pSeller === s.id ? "opacity-100" : "opacity-0")} />
                          <div className="flex min-w-0 flex-1 items-center gap-3 whitespace-nowrap">
                            <span className="item-nome min-w-0 flex-1 truncate" title={s.nickname}>Loja: {s.nickname}</span>
                            <span className="item-subtext ml-auto shrink-0 tabular-nums">Cust ID: {s.custId}</span>
                          </div>
                          <button
                            type="button"
                            aria-label={favoritas.includes(s.id) ? `Desafixar ${s.nickname}` : `Fixar ${s.nickname} no topo`}
                            aria-pressed={favoritas.includes(s.id)}
                            title={favoritas.includes(s.id) ? "Desafixar do topo" : "Fixar no topo"}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); alternarFav(s.id); }}
                            className="shrink-0 rounded-md p-1 text-muted-foreground transition-transform hover:text-primary active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Star className={cn("h-4 w-4", favoritas.includes(s.id) && "fill-primary text-primary")} />
                          </button>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Seleção de período por calendário */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Popover open={calOpen} onOpenChange={setCalOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "panel-control min-h-10 justify-start gap-2 border-border bg-card font-normal text-xs",
                    auditoria.vazio && "border-destructive/50 text-destructive",
                  )}
                  disabled={outraLoja && calendarioLoja.isLoading}
                  title="Selecionar período no calendário"
                >
                  <CalendarIcon className="h-4 w-4 text-neon-blue" />
                  <span className="tnum text-xs tracking-normal leading-none">{rotuloIntervalo}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 bg-card border-glass-border" align="start">
                <div className="flex flex-wrap items-center gap-1 border-b border-border/50 p-2">
                  {presets.map((p) => (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      key={p.label}
                      onClick={() => aplicarPreset(p)}
                      className="h-9 px-2 text-[11px]"
                    >
                      {p.label}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-pressed={activePeriod === "all"}
                    onClick={() => {
                      playClick();
                      setPPeriod("all");
                      setPRange({ from: minDate, to: anchorDate });
                      setCalOpen(false);
                    }}
                    className={cn(
                      "h-9 px-2 text-[11px]",
                      activePeriod === "all"
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
                    )}
                  >
                    Todo período
                  </Button>
                </div>

                <Calendar
                  mode="range"
                  defaultMonth={pRange?.from ?? anchorDate}
                  selected={pRange}
                  onSelect={(r) => aplicarIntervalo(r)}
                  numberOfMonths={2}
                  locale={ptBR}
                  fromDate={minDate}
                  toDate={anchorDate}
                  modifiers={{ comDado: (d: Date) => diasComDado.has(fmtISO(d)) }}
                  modifiersClassNames={{ comDado: "font-semibold text-neon-blue" }}
                  className={cn("p-3 pointer-events-auto")}
                />

                <div className="border-t border-border/50 px-3 py-2 text-[11px] text-muted-foreground space-y-0.5">
                  <div>
                    {outraLoja ? 'Limites de datas disponíveis: ' : 'Base disponível: '}
                    <span className="text-foreground tnum">
                      {fmtBR(minDate)} — {fmtBR(anchorDate)}
                    </span>{" "}
                    {!outraLoja && <>· <span className="tnum">{diasComDado.size}</span> data(s) com dado</>}
                  </div>
                  <div className={cn(auditoria.vazio && "text-destructive")}>
                    {pSeller !== selectedSeller ? 'Cobertura detalhada ainda não consultada para esta loja.' : <>
                    Seleção atual: <span className="tnum">{auditoria.registros}</span> registro(s) em{" "}
                    <span className="tnum">{auditoria.dias}</span> data(s)
                    {auditoria.vazio && " — nenhum dado neste intervalo"}
                    </>}
                  </div>
                  <div>Datas em azul possuem dado carregado para a loja selecionada.</div>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              type="button"
              onClick={ir}
              disabled={!pendente}
              className="panel-control botao-ir min-h-10 px-5 text-xs font-semibold"
              title={pendente ? "Carregar a loja e o período escolhidos" : "Nada novo para carregar"}
            >
              Ir
            </Button>

            {/* Refresh button */}
            {modoPainel && onModoPainelChange ? <div className="flex flex-wrap gap-1" role="group" aria-label="Profundidade do painel">
              <Button variant={modoPainel === 'didatico' ? 'secondary' : 'outline'} aria-pressed={modoPainel === 'didatico'} onClick={() => onModoPainelChange('didatico')} className="panel-control min-h-10 gap-2 text-xs text-primary"><GraduationCap className="h-4 w-4" aria-hidden="true" />Modo Didático</Button>
              <Button variant={modoPainel === 'avancado' ? 'secondary' : 'outline'} aria-pressed={modoPainel === 'avancado'} onClick={() => onModoPainelChange('avancado')} className="panel-control min-h-10 gap-2 text-xs"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" />Avançado</Button>
            </div> : <Button
              variant="outline"
              onClick={toggleJunior}
              aria-label="Modo didático"
              aria-pressed={juniorMode}
              className="panel-control border-border bg-card min-h-10 gap-2 text-xs"
              title={juniorMode ? "Ocultar orientações didáticas" : "Mostrar orientações didáticas"}
            >
              {juniorMode ? <GraduationCap className="h-4 w-4 text-primary" aria-hidden="true" /> : <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />}
              {juniorMode ? "Modo Didático" : "Modo Avançado"}
            </Button>}
            {onRefresh && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-busy={isRefreshing}
                className="panel-control h-10 w-10"
                title={isRefreshing ? "Atualizando dados" : "Atualizar dados"}
                aria-label={isRefreshing ? "Atualizando dados" : "Atualizar dados"}
              >
                <RefreshCw className={cn("h-4 w-4 text-neon-blue", isRefreshing && "animate-spin")} />
              </Button>
            )}

          </div>
        </div>

      </div>
    </motion.div>
  );
};

export default DashboardHeader;
