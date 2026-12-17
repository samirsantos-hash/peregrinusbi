/** Agrega os KPIs mensais (uma ou várias linhas por mês) para o Placar e o gráfico. */
export type MesAgregado = { mes: string; faturamento: number; ads: number; vendasAds: number; vendas: number; visitas: number };

export function porMes(kpis: any[]): MesAgregado[] {
  const mapa = new Map<string, MesAgregado>();
  for (const k of kpis) {
    const mes = String(k.date || "").slice(0, 7);
    if (!mes) continue;
    const a = mapa.get(mes) ?? { mes, faturamento: 0, ads: 0, vendasAds: 0, vendas: 0, visitas: 0 };
    a.faturamento += Number(k.tgmv) || 0;
    a.ads += Number(k.adsInvestment) || 0;
    a.vendasAds += Number(k.tgmvPads) || 0;
    a.vendas += Number(k.tsi) || 0;
    a.visitas += Number(k.visits) || 0;
    mapa.set(mes, a);
  }
  return [...mapa.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}

const NOMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const nomeMes = (mes: string) => `${NOMES[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`;
export const variacao = (atual: number, base: number | null | undefined) =>
  base && base > 0 && atual > 0 ? (atual / base - 1) * 100 : null;
