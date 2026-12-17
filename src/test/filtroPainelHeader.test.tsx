import { fireEvent, render, screen, cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useSoundFeedback', () => ({ useSoundFeedback: () => ({ playClick: vi.fn() }) }));
vi.mock('@/hooks/useJuniorMode', () => ({ useJuniorMode: () => ({ enabled: false, toggle: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ order: (_col: string, opts?: { ascending: boolean }) => ({ limit: async () => ({ data: [{ data: opts?.ascending === false ? '2026-11-27' : '2026-11-01' }], error: null }) }) }) }) }) } }));
afterEach(cleanup);
const data = (dia: number) => new Date(2026, 10, dia);
const Providers = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={new QueryClient()}><TooltipProvider>{children}</TooltipProvider></QueryClientProvider>;
const props = () => ({
  sellers: [{ id: 'londrina', nickname: 'AUTOPECASLONDRINA', custId: '793541906' }], selectedSeller: 'londrina',
  onSellerChange: vi.fn(), onPeriodChange: vi.fn(), onDateRangeChange: vi.fn(),
  dateRange: { from: data(1), to: data(27) },
  allKpis: [{ date: '2026-11-01', gmv: 1, upliftGmvM1: 0 }, { date: '2026-11-27', gmv: 2, upliftGmvM1: 0 }], filteredKpis: [],
});
describe('Ir confirma o filtro exibido', () => {
  it('selecionar uma loja antes do período usa a última data dela, não a da carteira', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollIntoView = vi.fn();
    const p = props();
    render(<Providers><DashboardHeader {...p} selectedSeller="" allKpis={[{ date: '2026-10-01', gmv: 1, upliftGmvM1: 0 }]} /></Providers>);
    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: /AUTOPECASLONDRINA/ }));
    await waitFor(() => expect(screen.getByTitle('Selecionar período no calendário')).toBeEnabled());
    fireEvent.click(screen.getByTitle('Selecionar período no calendário'));
    fireEvent.click(screen.getByRole('button', { name: '7D' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ir' }));
    expect(p.onSellerChange).toHaveBeenCalledWith('londrina');
    expect(p.onPeriodChange).toHaveBeenCalledWith('7');
    expect(p.onDateRangeChange).toHaveBeenCalledWith({ from: data(21), to: data(27) });
  });
  it('confirma sete dias exatos em vez de limpar o intervalo do preset', () => {
    const p = props();
    render(<Providers><DashboardHeader {...p} /></Providers>);
    fireEvent.click(screen.getByTitle('Selecionar período no calendário'));
    fireEvent.click(screen.getByRole('button', { name: '7D' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ir' }));
    expect(p.onPeriodChange).toHaveBeenCalledWith('7');
    expect(p.onDateRangeChange).toHaveBeenCalledWith({ from: data(21), to: data(27) });
  });
  it('remontar o cabeçalho não altera as datas confirmadas', () => {
    const p = props();
    const view = render(<Providers><DashboardHeader {...p} /></Providers>);
    view.unmount();
    render(<Providers><DashboardHeader {...p} dateRange={{ from: data(21), to: data(27) }} /></Providers>);
    expect(p.onDateRangeChange).not.toHaveBeenCalled();
    expect(p.onPeriodChange).not.toHaveBeenCalled();
  });
});