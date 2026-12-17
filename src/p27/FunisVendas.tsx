import { num, pct } from "@/lib/format";
import { useAnaliseMl } from "@/hooks/useAnaliseMl";
import Funil3D, { type Etapa } from "./Funil3D";
import { nomeMes, porMes } from "./dados";

type Total = { pedidos: number; unidades: number; visitas: number | null; cancelados: number };
const parte = (a: number | null, b: number | null) => (a != null && b ? pct((a / b) * 100, 2) : "—");

/** Funil de vendas: API do Mercado Livre quando a loja está conectada; senão, o histórico mensal. */
export default function FunisVendas({ custId, kpis, ate }: { custId?: string; kpis: any[]; ate?: string }) {
  const q = useAnaliseMl<{ atual: Total; periodo: { inicio: string; fim: string } }>(custId, "resumo");
  const a = q.data?.atual;
  const mes = porMes(kpis.filter((k) => !ate || String(k.date).slice(0, 7) <= ate.slice(0, 7))).at(-1);
  let etapas: Etapa[];
  let fonte: string;
  let extras: [string, string][];
  if (a) {
    const criados = a.pedidos + a.cancelados;
    etapas = [
      { rotulo: "Visitas", valor: num(a.visitas), taxa: "Topo · 100%" },
      { rotulo: "Pedidos", valor: num(criados), taxa: `Conversão ${parte(criados, a.visitas)}` },
      { rotulo: "Pagos", valor: num(a.pedidos), taxa: `${parte(a.pedidos, criados)} dos pedidos` },
    ];
    const br = (d: string) => d.split("-").reverse().join("/");
    fonte = `Mercado Livre · ${br(q.data!.periodo.inicio)} a ${br(q.data!.periodo.fim)}`;
    extras = [["Unidades", num(a.unidades)], ["Un. por pedido", num(a.pedidos ? a.unidades / a.pedidos : null, 1)], ["Cancelados", num(a.cancelados)]];
  } else {
    const visitas = mes?.visitas || null;
    const vendas = mes?.vendas || null;
    etapas = [
      { rotulo: "Visitas", valor: num(visitas), taxa: "Topo · 100%" },
      { rotulo: "Unidades", valor: num(vendas), taxa: `Conversão ${parte(vendas, visitas)}` },
    ];
    fonte = mes ? `Histórico mensal · ${nomeMes(mes.mes)}` : "Sem dados no período";
    extras = [["Faturamento por visita", visitas && mes ? `R$ ${num(mes.faturamento / visitas, 2)}` : "—"]];
  }
  return (
    <div className="p27-cartao">
      <h2>Funil de vendas</h2>
      <p className="p27-fonte">{fonte}</p>
      <Funil3D titulo="Funil de vendas" etapas={etapas} />
      <div className="p27-mini">{extras.map(([r, v]) => <div key={r}><span>{r}</span><b>{v}</b></div>)}</div>
    </div>
  );
}
