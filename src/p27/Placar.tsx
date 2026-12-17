import { brl, delta, num, pct, vezes } from "@/lib/format";
import { nomeMes, porMes, variacao } from "./dados";

type Props = { kpis: any[]; ate?: string };

/** Camada 1: os 4 números do último mês do período, comparados ao mês anterior. */
export default function Placar({ kpis, ate }: Props) {
  const meses = porMes(kpis).filter((m) => !ate || m.mes <= ate.slice(0, 7));
  const atual = meses[meses.length - 1];
  if (!atual) return null;
  const anterior = meses[meses.length - 2];
  const ticket = (m?: typeof atual) => (m && m.vendas > 0 ? m.faturamento / m.vendas : null);
  const ou = (v: number) => (v > 0 ? v : null);
  const vAds = variacao(atual.ads, anterior?.ads);
  const hoje = new Date();
  const andamento = atual.mes === `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;

  const cartoes = [
    { rotulo: "Faturamento", valor: brl(ou(atual.faturamento)), var: variacao(atual.faturamento, anterior?.faturamento) },
    { rotulo: "Unidades vendidas", valor: num(ou(atual.vendas)), var: variacao(atual.vendas, anterior?.vendas) },
    { rotulo: "Ticket médio", valor: brl(ticket(atual), true), var: variacao(ticket(atual) ?? 0, ticket(anterior)) },
    { rotulo: "Visitas", valor: num(ou(atual.visitas)), var: variacao(atual.visitas, anterior?.visitas) },
  ];

  return (
    <div className="p27-hero">
      <div className="p27-kpis">
        {cartoes.map((c) => (
          <div key={c.rotulo} className="p27-kpi">
            <span className="p27-rotulo">{c.rotulo} · {nomeMes(atual.mes)}{andamento ? " (em andamento)" : ""}</span>
            <strong>{c.valor}</strong>
            <em className={c.var == null ? "" : c.var >= 0 ? "sobe" : "desce"}>
              {c.var == null ? "Sem mês anterior" : `${delta(c.var)} vs ${nomeMes(anterior!.mes)}`}
            </em>
          </div>
        ))}
      </div>
      <div className="p27-ads">
        <span className="p27-rotulo">Product Ads · {nomeMes(atual.mes)}</span>
        <strong>{brl(ou(atual.ads))}</strong>
        <p className="p27-ads-var">{vAds == null ? "Sem mês anterior" : `${delta(vAds)} vs ${nomeMes(anterior!.mes)}`}</p>
        <div className="p27-ads-linhas">
          <div><span>ROAS</span><b>{vezes(atual.ads > 0 ? atual.vendasAds / atual.ads : null)}</b></div>
          <div><span>ACOS</span><b>{pct(atual.ads > 0 && atual.vendasAds > 0 ? (atual.ads / atual.vendasAds) * 100 : null)}</b></div>
          <div><span>TACOS</span><b>{pct(atual.ads > 0 && atual.faturamento > 0 ? (atual.ads / atual.faturamento) * 100 : null)}</b></div>
        </div>
      </div>
    </div>
  );
}
