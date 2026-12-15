import { useState, type ReactNode } from "react";
import { brl, num, pct, pctFracao, vezes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EligibilityItem } from "@/hooks/useEligibility";
import { nomeMes, porMes } from "./dados";
import { cobertura, codigoMlb, linkMlb } from "./anuncios";

type Props = {
  sellerId?: string;
  kpis: any[];
  ate?: string;
  estoque?: EligibilityItem[];
  abrir: (secao: string) => void;
  completo: ReactNode;
};

/** Camada 4: tabelas completas, filtro e histórico. */
export default function Detalhe({ sellerId, kpis, ate, estoque, abrir, completo }: Props) {
  const [busca, setBusca] = useState("");
  const [historico, setHistorico] = useState(false);
  const dentro = kpis.filter((k) => !ate || String(k.date).slice(0, 7) <= ate.slice(0, 7));
  const meses = porMes(dentro).reverse();
  const reputacao = [...new Map(
    [...dentro].sort((a, b) => String(a.date).localeCompare(String(b.date))).map((k) => [String(k.date).slice(0, 7), k]),
  )].reverse();
  const itens = (estoque ?? []).filter((i) => `${codigoMlb(i.itemId)} ${i.itemName}`.toLowerCase().includes(busca.toLowerCase().trim()));
  const link = (secao: string, rotulo: string) => (
    <Button variant="link" type="button" className="px-0" onClick={() => abrir(secao)}>{rotulo}</Button>
  );
  const taxa = (v: number) => pctFracao(v > 0 ? v : null, 2);

  return (
    <div className="p27-cartao">
      <Tabs defaultValue="vendas">
        <TabsList className="p27-abas-detalhe">
          <TabsTrigger value="vendas">Vendas</TabsTrigger>
          <TabsTrigger value="ads">Ads</TabsTrigger>
          <TabsTrigger value="estoque">Estoque</TabsTrigger>
          <TabsTrigger value="reputacao">Reputação</TabsTrigger>
        </TabsList>

        <TabsContent value="vendas">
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
          {historico && <div className="mt-4 space-y-5">{completo}</div>}
        </TabsContent>

        <TabsContent value="ads">
          <div className="p27-rolagem">
            <table className="p27-tabela">
              <thead><tr><th>Mês</th><th>Investimento</th><th>Receita Ads</th><th>ROAS</th><th>ACOS</th><th>TACOS</th></tr></thead>
              <tbody>
                {meses.map((m) => (
                  <tr key={m.mes}>
                    <td>{nomeMes(m.mes)}</td>
                    <td>{brl(m.ads || null)}</td>
                    <td>{brl(m.vendasAds || null)}</td>
                    <td>{vezes(m.ads > 0 ? m.vendasAds / m.ads : null)}</td>
                    <td>{pct(m.ads > 0 && m.vendasAds > 0 ? (m.ads / m.vendasAds) * 100 : null)}</td>
                    <td>{pct(m.ads > 0 && m.faturamento > 0 ? (m.ads / m.faturamento) * 100 : null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {link("publicidade", "Abrir análise de publicidade")}
        </TabsContent>

        <TabsContent value="estoque">
          {!sellerId ? (
            <p className="p27-aviso">Selecione uma loja para ver o estoque por anúncio.</p>
          ) : (
            <>
              <Input className="max-w-sm" placeholder="Filtrar por MLB ou nome" aria-label="Filtrar anúncios" value={busca} onChange={(e) => setBusca(e.target.value)} />
              <div className="p27-rolagem alta">
                <table className="p27-tabela">
                  <thead><tr><th>Anúncio</th><th>Estoque médio 7d</th><th>Pedidos 7d</th><th>Cobertura (dias)</th></tr></thead>
                  <tbody>
                    {itens.map((i) => (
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
              {!itens.length && <p className="p27-aviso">Nenhum anúncio na base de estoque.</p>}
            </>
          )}
          {link("logistics", "Abrir análise de logística")}
        </TabsContent>

        <TabsContent value="reputacao">
          <div className="p27-rolagem">
            <table className="p27-tabela">
              <thead><tr><th>Mês</th>{sellerId && <th>Nível</th>}<th>Reclamações</th><th>Atrasos</th><th>Cancelamentos</th></tr></thead>
              <tbody>
                {reputacao.map(([mes, k]) => (
                  <tr key={mes}>
                    <td>{nomeMes(mes)}</td>
                    {sellerId && <td>{k.repLevel || "—"}</td>}
                    <td>{taxa(k.repClaimsRate)}</td>
                    <td>{taxa(k.repDelayedRate)}</td>
                    <td>{taxa(k.repCancellationsRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {link("reputation", "Abrir análise de reputação")}
        </TabsContent>
      </Tabs>
    </div>
  );
}
