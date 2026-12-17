import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { FiltroPainelContext } from '@/lib/filtroPainel';
import { useAnaliseMl } from './useAnaliseMl';
const mocks = vi.hoisted(() => ({ chamar: vi.fn(async (_nome: string, corpo: Record<string, unknown>) => corpo) }));
vi.mock('@/lib/mlFuncoes', () => ({ chamarFuncaoMl: mocks.chamar }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: [{ account_id: 'conta' }], error: null }) }) }) }) } }));

describe('consulta segue loja e datas sem cache cruzado', () => {
  it('trocar período e depois loja produz leituras distintas com ambas as datas', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let filtro = { sellerId: 'londrina', custId: '793541906', inicio: '2026-11-21', fim: '2026-11-27' };
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}><FiltroPainelContext.Provider value={filtro}>{children}</FiltroPainelContext.Provider></QueryClientProvider>;
    const hook = renderHook(() => useAnaliseMl<Record<string, unknown>>(filtro.custId, 'resumo'), { wrapper });
    await waitFor(() => expect(hook.result.current.data?.inicio).toBe('2026-11-21'));
    act(() => { filtro = { ...filtro, inicio: '2026-11-13' }; hook.rerender(); });
    await waitFor(() => expect(hook.result.current.data?.inicio).toBe('2026-11-13'));
    act(() => { filtro = { ...filtro, sellerId: 'outra', custId: '123456789' }; hook.rerender(); });
    await waitFor(() => expect(hook.result.current.data?.cust_id).toBe('123456789'));
    expect(mocks.chamar).toHaveBeenCalledWith('ml-analise-loja', { cust_id: '793541906', modo: 'resumo', inicio: '2026-11-21', fim: '2026-11-27' });
    expect(mocks.chamar).toHaveBeenCalledWith('ml-analise-loja', { cust_id: '123456789', modo: 'resumo', inicio: '2026-11-13', fim: '2026-11-27' });
    hook.unmount(); client.clear();
  });
});