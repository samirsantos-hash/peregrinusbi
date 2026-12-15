import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { num, pct, brl } from "@/lib/format";
import { EmptyState } from "@/components/ds";
import { DialogoPrevia } from "@/components/ml/acoes/DialogoPrevia";
import { ErroAcao } from "@/components/ml/acoes/AlterarPreco";
import { VisaoGeralAds } from "@/components/ml/ads/VisaoGeralAds";
import { CampanhasAds } from "@/components/ml/ads/CampanhasAds";
import { AnunciosAds } from "@/components/ml/ads/AnunciosAds";
import Funil3D from "./Funil3D";
import { DIAS_ADS, usePainelPublicidade } from "./usePainelPublicidade";

const parte = (a: number | null, b: number | null) => (a != null && b ? pct((a / b) * 100, 2) : "—");

export default function AdsSecao({ sec, custId, irPara }: { sec: string; custId: string; irPara: (sec: string) => void }) {
  const p = usePainelPublicidade(custId);
  const pagina = `/publicidade?loja=${encodeURIComponent(custId)}`;
  if (p.carregando) return <p className="p27-cartao flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando publicidade…</p>;
  if (p.erro) return <EmptyState falta="Não foi possível carregar os dados de publicidade." acao="Recarregue a página." />;
  if (p.semConta || p.semLeitura || !p.dados)
    return (
      <div className="p27-cartao">
        <p>Publicidade ainda não disponível para esta loja.</p>
        <Link className="p27-link" to={pagina}>Abrir a página de Publicidade para ler as campanhas</Link>
      </div>
    );
  const { painel, totais, porCampanha, faturamentoEm } = p.dados;
  return (
    <div className="p27-visao">
      <p className="p27-fonte">Publicidade: últimos {DIAS_ADS} dias (não segue o período do topo). <Link className="p27-link" to={pagina}>Outros períodos e limites</Link></p>
      {sec === "visao" && <VisaoGeralAds painel={painel} faturamentoEm={faturamentoEm} aoVerAnuncios={() => irPara("patrocinados")} />}
      {sec === "funil" && (
        <div className="p27-funil-lado">
        <div className="p27-cartao">
          <h2>Funil de publicidade</h2>
          <Funil3D titulo="Funil de publicidade" etapas={[
            { rotulo: "Impressões", valor: num(totais.impressoes), taxa: "Topo · 100%" },
            { rotulo: "Cliques", valor: num(totais.cliques), taxa: `CTR ${parte(totais.cliques, totais.impressoes)}` },
            { rotulo: "Vendas via Ads", valor: num(totais.unidades), taxa: `Conversão ${parte(totais.unidades, totais.cliques)}` },
          ]} />
          <div className="p27-mini">
            <div><span>CPC</span><b>{brl(totais.custo != null && totais.cliques ? totais.custo / totais.cliques : null, true)}</b></div>
            <div><span>Custo por venda</span><b>{brl(totais.custo != null && totais.unidades ? totais.custo / totais.unidades : null, true)}</b></div>
          </div>
        </div>
        <div className="p27-cartao">
          <h2>Funil por campanha</h2>
          <div className="p27-rolagem">
            <table className="p27-tabela">
              <thead><tr><th>Campanha</th><th>Impressões</th><th>Cliques</th><th>CTR</th><th>Vendas</th><th>Conversão</th></tr></thead>
              <tbody>
                {porCampanha.map((c) => (
                  <tr key={c.id}><td>{c.nome}</td><td>{num(c.prints)}</td><td>{num(c.clicks)}</td><td>{parte(c.clicks, c.prints)}</td><td>{num(c.units)}</td><td>{parte(c.units, c.clicks)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}
      {sec === "campanhas" && <CampanhasAds painel={painel} acao={p.acao} custId={custId} contaId={p.contaId} />}
      {sec === "patrocinados" && <AnunciosAds painel={painel} acao={p.acao} accountId={p.contaId} filtroInicial={null} />}
      {p.acao.erro && p.acao.estado.fase === "ocioso" && <ErroAcao mensagem={p.acao.erro} aoFechar={p.acao.fechar} />}
      <DialogoPrevia acao={p.acao} titulo="Publicidade" textoConfirmar="Confirmar no Mercado Livre" />
    </div>
  );
}
