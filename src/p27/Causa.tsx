import { brl, delta, num, pct, vezes } from "@/lib/format";
import { nomeMes, porMes, variacao } from "./dados";

/** Camada 2: por que o faturamento mudou (visitas × conversão × ticket) e o peso do Ads. */
export default function Causa({ kpis, ate }: { kpis: any[]; ate?: string }) {
  const meses = porMes(kpis).filter((m) => !ate || m.mes <= ate.slice(0, 7));
  const atual = meses[meses.length - 1];
  if (!atual) return null;
  const ant = meses[meses.length - 2];
  const conv = (m?: typeof atual) => (m && m.visitas > 0 && m.vendas > 0 ? (m.vendas / m.visitas) * 100 : null);
  const ticket = (m?: typeof atual) => (m && m.vendas > 0 ? m.faturamento / m.vendas : null);

  const fatores = [
    { nome: "Visitas", valor: num(atual.visitas || null), var: variacao(atual.visitas, ant?.visitas) },
    { nome: "Conversão", valor: pct(conv(atual), 2), var: variacao(conv(atual) ?? 0, conv(ant)) },
    { nome: "Ticket médio", valor: brl(ticket(atual), true), var: variacao(ticket(atual) ?? 0, ticket(ant)) },
  ];
  const total = variacao(atual.faturamento, ant?.faturamento);
  // Principal causa: o fator que mais puxou na mesma direção do faturamento.
  const principal =
    total == null || Math.abs(total) < 0.05
      ? null
      : fatores
          .filter((f) => f.var != null && Math.sign(f.var) === Math.sign(total))
          .sort((a, b) => Math.abs(Math.log1p(b.var! / 100)) - Math.abs(Math.log1p(a.var! / 100)))[0];

  const ads = meses.slice(-6);
  const maior = Math.max(...ads.map((m) => m.vendasAds), 1);

  return (
    <div className="p27-duas">
      <div className="p27-cartao">
        <h2>Visitas × conversão × ticket</h2>
        <span className="p27-rotulo">{ant ? `${nomeMes(atual.mes)} vs ${nomeMes(ant.mes)}` : nomeMes(atual.mes)}</span>
        <div className="p27-fatores">
          {fatores.map((f) => (
            <div key={f.nome} className={principal?.nome === f.nome ? "principal" : ""}>
              <span className="p27-rotulo">{f.nome}</span>
              <strong>{f.valor}</strong>
              <em className={f.var == null ? "" : f.var >= 0 ? "sobe" : "desce"}>{delta(f.var)}</em>
            </div>
          ))}
        </div>
        <p className="p27-leitura">
          {total == null
            ? "Sem mês anterior para explicar a mudança."
            : principal
              ? <>Faturamento {delta(total)}. Maior peso: <b>{principal.nome.toLowerCase()}</b> ({delta(principal.var)}).</>
              : `Faturamento ${delta(total)} no mês.`}
        </p>
      </div>
      <div className="p27-cartao">
        <h2>Product Ads</h2>
        <span className="p27-rotulo">Investimento, receita atribuída e ROAS</span>
        <table className="p27-tabela">
          <thead><tr><th>Mês</th><th>Investimento</th><th>Receita Ads</th><th className="barra" /><th>ROAS</th></tr></thead>
          <tbody>
            {ads.map((m) => (
              <tr key={m.mes}>
                <td>{nomeMes(m.mes)}</td>
                <td>{brl(m.ads || null)}</td>
                <td>{brl(m.vendasAds || null)}</td>
                <td className="barra"><i style={{ width: `${(m.vendasAds / maior) * 100}%` }} /></td>
                <td><b>{vezes(m.ads > 0 ? m.vendasAds / m.ads : null)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
