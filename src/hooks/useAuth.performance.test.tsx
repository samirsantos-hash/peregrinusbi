import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const getSession = vi.fn(async () => ({ data: { session: { user: { id: "current-user" }, expires_at: 9999999999 } } }));
  const unsubscribe = vi.fn();
  const onAuthStateChange = vi.fn(() => ({ data: { subscription: { unsubscribe } } }));
  const from = vi.fn((table: string) => ({ select: () => ({ eq: () => {
    const request = Promise.resolve({ data: table === "user_roles" ? [{ role: "admin" }] : { must_change_password: false }, error: null });
    return Object.assign(request, { maybeSingle: () => request });
  } }) }));
  return { getSession, onAuthStateChange, unsubscribe, from };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: mocks, from: mocks.from } }));
vi.mock("@/lib/cachePainel", () => ({ limparCachePainel: vi.fn() }));
vi.mock("@/hooks/useMyAccess", () => ({ limparAcessoCompartilhado: vi.fn() }));

import { AuthProvider, limparPerfilCompartilhado, useAuth } from "./useAuth";

afterEach(() => { cleanup(); limparPerfilCompartilhado(); vi.clearAllMocks(); });

describe("sessão compartilhada", () => {
  it("restaura a sessão e o perfil uma vez para vários consumidores", async () => {
    const states: boolean[] = [];
    function Consumer() { const auth = useAuth(); states.push(!auth.loading && auth.user?.id === "current-user" && auth.isAdmin); return null; }
    render(<AuthProvider><Consumer /><Consumer /><Consumer /></AuthProvider>);
    await waitFor(() => expect(states.slice(-3)).toEqual([true, true, true]));
    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(mocks.onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledTimes(2);
    cleanup();
    expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
  });
});