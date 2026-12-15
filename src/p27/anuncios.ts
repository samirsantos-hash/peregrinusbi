import type { EligibilityItem } from "@/hooks/useEligibility";
import type { ListingQuality } from "@/hooks/useListingsQuality";

export const codigoMlb = (itemId: string) => `MLB${String(itemId).replace(/\D/g, "")}`;
export const linkMlb = (itemId: string) => `https://produto.mercadolivre.com.br/MLB-${String(itemId).replace(/\D/g, "")}`;
export const cobertura = (i: EligibilityItem) => (i.pedidos7d > 0 ? i.estoqueMedio7d / (i.pedidos7d / 7) : null);

export type Acao = { mlb: string; link: string; nome: string; nivel: 0 | 1 | 2; alerta: string; passo: string; pedidos: number };

/** Uma linha por anúncio, com o alerta mais grave e o próximo passo. */
export function listarAcoes(estoque: EligibilityItem[], qualidade: ListingQuality[]): Acao[] {
  const mapa = new Map<string, Acao>();
  const somar = (a: Acao) => {
    const antes = mapa.get(a.mlb);
    if (!antes) return void mapa.set(a.mlb, a);
    const [grave, leve] = a.nivel < antes.nivel ? [a, antes] : [antes, a];
    mapa.set(a.mlb, {
      ...grave,
      nome: grave.nome || leve.nome,
      pedidos: Math.max(grave.pedidos, leve.pedidos),
      passo: grave.passo === leve.passo ? grave.passo : `${grave.passo} · depois: ${leve.passo}`,
    });
  };

  for (const i of estoque) {
    const base = { mlb: codigoMlb(i.itemId), link: linkMlb(i.itemId), nome: i.itemName, pedidos: i.pedidos7d };
    const dias = cobertura(i);
    // Mesma regra de ruptura usada em Metas: cobertura abaixo de 14 dias.
    if (dias != null && dias < 14) {
      somar({ ...base, nivel: dias < 7 ? 0 : 1, alerta: `Estoque para ${Math.floor(dias)} ${Math.floor(dias) === 1 ? "dia" : "dias"}`, passo: "Repor estoque" });
    }
    if (i.flagItemSOptin && i.pedidos7d > 5) {
      somar({ ...base, nivel: 1, alerta: "Prioridade de ativação", passo: i.acaoRecomendada || "Ativar promoção" });
    }
  }
  for (const q of qualidade) {
    if (!q.issues.length) continue;
    somar({ mlb: codigoMlb(q.itemId), link: linkMlb(q.itemId), nome: "", pedidos: 0, nivel: 2, alerta: "Qualidade abaixo de 70", passo: q.issues.slice(0, 2).join(" e ") });
  }
  return [...mapa.values()].sort((a, b) => a.nivel - b.nivel || b.pedidos - a.pedidos);
}
