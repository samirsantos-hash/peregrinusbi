import { lazy, Suspense, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { brl, num, pct, pctFracao } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePermissoes } from "@/hooks/usePermissoes";
import type { EligibilityItem } from "@/hooks/useEligibility";
import type { ListingQuality } from "@/hooks/useListingsQuality";
import { nomeMes, porMes } from "./dados";
import { cobertura, codigoMlb, linkMlb } from "./anuncios";
import { VISTAS, type Vista } from "./vistas";
import Placar from "./Placar";
import GraficoProjetado from "./GraficoProjetado";

const ProdutosMaisVendidos = lazy(() => import("@/components/dashboard/ProdutosMaisVendidos"));
const CancelamentosMensais = lazy(() => import("@/components/ml/CancelamentosMensais"));
const AnunciosMaisCancelados = lazy(() => import("@/components/ml/AnunciosMaisCancelados"));
const FunisVendas = lazy(() => import("./FunisVendas"));
const AdsSecao = lazy(() => import("./AdsSecao"));
const StockoutRiskPanel = lazy(() => import("@/components/dashboard/StockoutRiskPanel"));
const FullProdutosApi = lazy(() => import("@/components/pock/FullProdutosApi"));
const UpliftFullPanel = lazy(() => import("@/components/seller/UpliftFullPanel"));
const FlexDesempenho = lazy(() => import("@/components/dashboard/FlexDesempenho"));
const PerfilReputacao = lazy(() => import("@/components/dashboard/PerfilReputacao"));
const ReputationPanel = lazy(() => import("@/components/dashboard/ReputationPanel"));
const QualityIndexPanel = lazy(() => import("@/components/seller/QualityIndexPanel"));
const CriticalListingsTable = lazy(() => import("@/components/dashboard/CriticalListingsTable"));

export type DadosSecao = {
  sellerId?: string;
  custId?: string;
  loja?: any;
  lojasFlex: any[];
  kpis: any[];
  kpisPeriodo: any[];
  granularidade: string;
  ate?: string;
  periodo?: { inicio: string; fim: string };
  estoque?: EligibilityItem[];
  qualidade?: ListingQuality[];
  completo: ReactNode;
};

const Carregando = () => <p className="p27-cartao flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;

/** Uma subseção do menu rápido (Vendas, Ads, Estoque ou Reputação). */
export default function Secao({ vista, sec, irPara, ...d }: DadosSecao & { vista: Exclude<Vista, "geral">; sec?: string; irPara: (sec: string) => void }) {
  const { pode } = usePermissoes();
  const grupo = VISTAS.find((v) => v.id === vista)!;
  const itens = grupo.itens.filter((i) => pode(i.permissao));
  const atual = itens.find((i) => i.id === sec) ?? itens[0];
  if (!atual) return null;
  return (
    <div className="p27-visao">
      <div className="p27-sub" role="tablist" aria-label={grupo.nome}>
        {itens.map((i) => (
          <button key={i.id} type="button" role="tab" aria-selected={i.id === atual.id} onClick={() => irPara(i.id)}>{i.nome}</button>
        ))}
      </div>
      <Suspense fallback={<Carregando />}>
        <Conteudo key={`${d.sellerId ?? "carteira"}-${vista}-${atual.id}`} chave={`${vista}.${atual.id}`} irPara={irPara} {...d} />
      </Suspense>
    </div>
  );
}

function Conteudo({ chave, irPara, ...d }: DadosSecao & { chave: string; irPara: (sec: string) => void }) {
  const [busca, setBusca] = useState("");
  const [historico, setHistorico] = useState(false);
  const ate = d.ate;
  const meses = porMes(d.kpis.filter((k) => !ate || String(k.date).slice(0, 7) <= ate.slice(0, 7))).reverse();
  const ultimo = [...d.kpisPeriodo].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  const [vista] = chave.split(".");

  if (chave === "vendas.faturamento")
    return (<>
      <Placar kpis={d.kpis} ate={ate} />
      <GraficoProjetado sellerId={d.sellerId} kpis={d.kpis} ate={ate} />
      <div className="p27-cartao">
        <h2>Mês a mês</h2>
        <div className="p27-rolagem">
          <table className="p27-tabela">
            <thead><tr><th>Mês</th><th>Faturamento</th><th>Unidades</th><th>Visitas</th><th>Conversão</th><th>Ticket médio</th></tr></thead>
            <tbody>
              {meses.map((m) => (
                <tr key={m.mes}>
                  <td>{nomeMes(m.mes)}</td>
                  <td>{brl(m.faturamento || null)}</td>
                  <td>{num(m.vendas || null)}</td>
                  <td>{num(m.visitas || null)}</td>
                  <td>{pct(m.visitas > 0 && m.vendas > 0 ? (m.vendas / m.visitas) * 100 : null, 2)}</td>
                  <td>{brl(m.vendas > 0 ? m.faturamento / m.vendas : null, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Button variant="outline" type="button" className="mt-4" onClick={() => setHistorico(!historico)} aria-expanded={historico}>
          {historico ? "Fechar histórico completo" : "Abrir histórico e diagnóstico completo"}
        </Button>
        {historico && <div className="mt-4 space-y-5">{d.completo}</div>}
      </div>
    </>);

  // As demais subseções são por loja.
  if (!d.sellerId || !d.custId) return <p className="p27-cartao">Selecione uma loja no campo Loja para ver esta seção.</p>;

  if (chave === "vendas.funil")
    return (
      <div className="p27-funil-lado">
        <FunisVendas custId={d.custId} kpis={d.kpis} ate={ate} />
        <div className="p27-cartao">
          <h2>Conversão mês a mês</h2>
          <div className="p27-rolagem">
            <table className="p27-tabela">
              <thead><tr><th>Mês</th><th>Visitas</th><th>Unidades</th><th>Conversão</th><th>Faturamento por visita</th></tr></thead>
              <tbody>
                {meses.map((m) => (
                  <tr key={m.mes}>
                    <td>{nomeMes(m.mes)}</td>
                    <td>{num(m.visitas || null)}</td>
                    <td>{num(m.vendas || null)}</td>
                    <td>{pct(m.visitas > 0 && m.vendas > 0 ? (m.vendas / m.visitas) * 100 : null, 2)}</td>
                    <td>{brl(m.visitas > 0 && m.faturamento > 0 ? m.faturamento / m.visitas : null, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  if (chave === "vendas.anuncios") return <ProdutosMaisVendidos custId={d.custId} />;
  if (chave === "vendas.cancelamentos")
    return (
      <div className="p27-cartao">
        <CancelamentosMensais custId={d.custId} />
        {d.periodo && <AnunciosMaisCancelados custId={d.custId} periodo={d.periodo} />}
      </div>
    );
  if (vista === "ads") return <AdsSecao sec={chave.split(".")[1]} custId={d.custId} irPara={irPara} />;

  if (chave === "estoque.visao") {
    const todos = d.estoque ?? [];
    const dias = todos.map(cobertura).filter((c): c is number => c != null);
    const lista = todos.filter((i) => `${codigoMlb(i.itemId)} ${i.itemName}`.toLowerCase().includes(busca.toLowerCase().trim()));
    const kpi = (r: string, v: string) => <div className="p27-cartao"><span className="p27-rotulo">{r}</span><b className="p27-numero">{v}</b></div>;
    return (<>
      <div className="p27-grade">
        {kpi("Anúncios na base", num(todos.length || null))}
        {kpi("Unidades (média 7d)", num(todos.length ? todos.reduce((s, i) => s + (Number(i.estoqueMedio7d) || 0), 0) : null))}
        {kpi("Menos de 14 dias", num(dias.length ? dias.filter((c) => c < 14).length : null))}
        {kpi("Mais de 60 dias", num(dias.length ? dias.filter((c) => c > 60).length : null))}
      </div>
      <div className="p27-cartao">
        <h2>Estoque por anúncio</h2>
        <Input className="max-w-sm" placeholder="Filtrar por MLB ou nome" aria-label="Filtrar anúncios" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="p27-rolagem alta">
          <table className="p27-tabela">
            <thead><tr><th>Anúncio</th><th>Estoque médio 7d</th><th>Pedidos 7d</th><th>Cobertura (dias)</th></tr></thead>
            <tbody>
              {lista.map((i) => (
                <tr key={i.id}>
                  <td><a href={linkMlb(i.itemId)} target="_blank" rel="noreferrer">{codigoMlb(i.itemId)}</a><small>{i.itemName}</small></td>
                  <td>{num(i.estoqueMedio7d)}</td>
                  <td>{num(i.pedidos7d)}</td>
                  <td>{num(cobertura(i))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!lista.length && <p className="p27-aviso">Nenhum anúncio na base de estoque.</p>}
      </div>
    </>);
  }
  if (chave === "estoque.ruptura") return <StockoutRiskPanel sellerId={d.sellerId} custId={d.custId} />;
  if (chave === "estoque.full") return <><FullProdutosApi custId={d.custId} /><UpliftFullPanel custId={d.custId} /></>;
  if (chave === "estoque.flex") return <FlexDesempenho lojas={d.lojasFlex} />;

  if (chave === "reputacao.perfil" || chave === "reputacao.tiers")
    return <PerfilReputacao seller={d.loja} repLevel={ultimo?.repLevel} requisitos={chave === "reputacao.tiers"} kpi={ultimo} />;
  if (chave === "reputacao.qualidade")
    return <><QualityIndexPanel custId={d.custId} sellerUuid={d.sellerId} /><CriticalListingsTable listings={d.qualidade ?? []} /></>;

  const reputacao = [...new Map([...d.kpis].sort((a, b) => String(a.date).localeCompare(String(b.date))).map((k) => [String(k.date).slice(0, 7), k]))].reverse();
  const taxa = (v: number) => pctFracao(v > 0 ? v : null, 2);
  return (<>
    <div className="p27-cartao">
      <h2>Reclamações e atrasos por mês</h2>
      <div className="p27-rolagem">
        <table className="p27-tabela">
          <thead><tr><th>Mês</th><th>Nível</th><th>Reclamações</th><th>Atrasos</th><th>Cancelamentos</th></tr></thead>
          <tbody>
            {reputacao.map(([mes, k]) => (
              <tr key={mes}><td>{nomeMes(mes)}</td><td>{k.repLevel || "—"}</td><td>{taxa(k.repClaimsRate)}</td><td>{taxa(k.repDelayedRate)}</td><td>{taxa(k.repCancellationsRate)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    <ReputationPanel kpis={d.kpisPeriodo} dataGranularity={d.granularidade === "daily" ? "daily" : "consolidated"} />
  </>);
}
