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