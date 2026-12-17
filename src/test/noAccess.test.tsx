import { render, cleanup, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NoAccess from '@/pages/NoAccess';

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), refetch: vi.fn(), state: { data: [] as { custId: string }[], isSuccess: true, isError: false, isFetching: false } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock('@/hooks/useSellerData', () => ({ useSellers: () => ({ ...mocks.state, refetch: mocks.refetch }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));

describe('recuperação de acesso após liberação', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    Object.assign(mocks.state, { data: [], isSuccess: true, isError: false, isFetching: false });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  it('entra no painel ao receber as duas lojas autorizadas da Auto Milani', () => {
    const view = render(<NoAccess />);
    expect(mocks.navigate).not.toHaveBeenCalled();
    mocks.state.data = [{ custId: '2264903274' }, { custId: '3363090621' }];
    view.rerender(<NoAccess />);
    expect(mocks.navigate).toHaveBeenCalledWith('/', { replace: true });
  });
  it('não usa uma leitura com erro ou ainda em andamento para entrar', () => {
    Object.assign(mocks.state, { data: [{ custId: '3363090621' }], isSuccess: false, isError: true });
    const view = render(<NoAccess />);
    expect(mocks.navigate).not.toHaveBeenCalled();
    Object.assign(mocks.state, { isSuccess: true, isError: false, isFetching: true });
    view.rerender(<NoAccess />);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it('reconfere as liberações a cada 30 segundos e interrompe ao sair da tela', () => {
    const view = render(<NoAccess />);
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(mocks.refetch).toHaveBeenCalledTimes(2);
    view.unmount();
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(mocks.refetch).toHaveBeenCalledTimes(2);
  });
});