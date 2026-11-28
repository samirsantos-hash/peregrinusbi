import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSellers } from "@/hooks/useSellerData";

export interface AllowedSeller {
  custId: string;
  nickname: string;
}

/**
 * Retorna as lojas (cust_ids) que o usuário atual está autorizado a ver.
 * A leitura passa por RLS (`sellers` + `user_access_control`), portanto
 * qualquer tentativa de acessar cust_ids fora da lista é bloqueada no banco.
 */
// Session/logout clears QueryClient in PersistenciaCache; no separate promise cache remains.
export function limparAcessoCompartilhado() {}

export function useMyAccess() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const enabled = !authLoading && !!user;
  const sellers = useSellers(enabled);
  const access = useQuery({
    queryKey: ["my-store-access", user?.id],
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase.from("user_access_control").select("allowed_cust_ids").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return (data?.allowed_cust_ids ?? []) as string[];
    },
  });
  const allowedSellers = useMemo<AllowedSeller[]>(() => !enabled ? [] : (sellers.data ?? []).map(s => ({ custId: String(s.custId), nickname: s.nickname })), [enabled, sellers.data]);
  const allowedCustIds = !enabled ? [] : isAdmin ? allowedSellers.map(s => s.custId) : access.data ?? [];
  return { allowedCustIds, allowedSellers, isAdmin, loading: authLoading || (enabled && (sellers.isPending || access.isPending)), error: sellers.error ?? access.error };
}