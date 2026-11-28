import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { calcularJanelas, type Loja, type Janelas, type Totais } from "@/lib/carteiraDeepDive/calculo";
import { lerResumoDiario } from "@/lib/carteiraDeepDive/resumoDiario";

export interface DadosDeepDive {
  ref: string;
  janelas: Janelas;
  lojas: Loja[];
  atual: Map<string, Totais>;
  anterior: Map<string, Totais>;
  anoAnterior: Map<string, Totais>;
  /** pedidos do mês corrente (total mensal, sem recorte diário) */
  pedidos: Map<string, number>;
}

async function diarias(ids: string[], ini: string, fim: string): Promise<Map<string, Totais>> {
  const { data, error } = await fetchAllRows<{ seller_id: string; totais: unknown }>((a, b) =>
    supabase.rpc("indicadores_diarios_resumo", { p_seller_ids: ids, p_inicio: ini, p_fim: fim })
      .order("seller_id").range(a, b),
  );
  if (error) throw new Error(`Falha ao ler vendas diárias: ${error.message}`);
  return new Map(data.map(row => [row.seller_id, lerResumoDiario(row.totais)]));
}

export function useCarteiraDeepDive() {
  return useQuery({
    queryKey: ["carteira-deep-dive"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<DadosDeepDive> => {
      const ultimo = await supabase.from("sellers_kpi_daily").select("data").order("data", { ascending: false }).limit(1).maybeSingle();
      if (ultimo.error) throw new Error(`Falha ao achar a data de referência: ${ultimo.error.message}`);
      if (!ultimo.data?.data) throw new Error("Não há vendas diárias carregadas para a sua carteira.");
      const ref = String(ultimo.data.data);
      const janelas = calcularJanelas(ref);

      const lojasQ = await fetchAllRows((a, b) =>
        supabase.from("sellers").select("id, cust_id, nickname, vertical_dominant, fecha_in, fecha_out")
          .order("nickname").order("id").range(a, b),
      );
      if (lojasQ.error) throw new Error(`Falha ao ler lojas: ${lojasQ.error.message}`);
      const lojas: Loja[] = lojasQ.data.map((s: any) => ({
        id: s.id, custId: String(s.cust_id), nickname: s.nickname,
        vertical: s.vertical_dominant || null, fechaIn: s.fecha_in, fechaOut: s.fecha_out,
      }));

      const ids = lojas.map(loja => loja.id);
      const mesId = Number(ref.slice(0, 7).replace("-", ""));
      const [a, p, y, ped] = await Promise.all([
        diarias(ids, janelas.atual.ini, janelas.atual.fim),
        diarias(ids, janelas.anterior.ini, janelas.anterior.fim),
        diarias(ids, janelas.anoAnterior.ini, janelas.anoAnterior.fim),
        fetchAllRows((x, z) => supabase.from("sellers_kpi").select("seller_id, tgmv_orders").eq("tim_month_id", mesId)
          .not("tgmv_orders", "is", null).order("seller_id").range(x, z)),
      ]);
      if (ped.error) throw new Error(`Falha ao ler pedidos: ${ped.error.message}`);
      const pedidos = new Map<string, number>();
      ped.data.forEach((r: any) => pedidos.set(r.seller_id, (pedidos.get(r.seller_id) ?? 0) + Number(r.tgmv_orders)));

      return {
        ref, janelas, lojas, pedidos,
        atual: a,
        anterior: p,
        anoAnterior: y,
      };
    },
  });
}
