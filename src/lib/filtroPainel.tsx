import { createContext, useContext } from 'react';

export type FiltroPainel = { sellerId: string; custId?: string; inicio?: string; fim?: string };
export const FiltroPainelContext = createContext<FiltroPainel | null>(null);
export const useFiltroPainel = () => useContext(FiltroPainelContext);

/** Never substitute another store or the full history for an empty selection. */
export function filtrarPeriodoLoja<T extends { date: string; sellerId?: string }>(linhas: T[], filtro: FiltroPainel): T[] {
  if (!filtro.inicio || !filtro.fim) return [];
  return linhas.filter(l => (!filtro.sellerId || l.sellerId === filtro.sellerId)
    && l.date.slice(0, 10) >= String(filtro.inicio) && l.date.slice(0, 10) <= String(filtro.fim));
}
/** A consulta ao vivo aceita até 366 dias completos, até ontem (UTC): recorta seleções maiores (Todo período, trimestres antigos) para os últimos dias válidos. */
export function janelaAoVivo(inicio?: string, fim?: string, hoje = new Date()): { inicio: string; fim: string } | null {
  if (!inicio || !fim) return null;
  const ontem = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() - 1)).toISOString().slice(0, 10);
  const f = fim > ontem ? ontem : fim;
  const limite = new Date(Date.parse(f + 'T00:00:00Z') - 365 * 86_400_000).toISOString().slice(0, 10);
  const i = inicio < limite ? limite : inicio;
  return i > f ? null : { inicio: i, fim: f };
}
