CREATE INDEX IF NOT EXISTS ml_ads_metrics_daily_conta_nivel_dia_idx
  ON public.ml_ads_metrics_daily (account_id, nivel, dia, campaign_id);

CREATE OR REPLACE FUNCTION public.ml_ads_resumo_diario(
  p_account_id uuid,
  p_inicio date,
  p_fim date
)
RETURNS TABLE (
  dia date,
  prints numeric,
  cost numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    m.dia,
    CASE
      WHEN bool_or(m.prints IS NULL OR m.prints < 0) THEN NULL
      ELSE SUM(m.prints)
    END AS prints,
    CASE
      WHEN bool_or(m.cost IS NULL OR m.cost < 0) THEN NULL
      ELSE SUM(m.cost)
    END AS cost
  FROM public.ml_ads_metrics_daily m
  WHERE m.account_id = p_account_id
    AND m.nivel = 'campanha'
    AND m.dia >= p_inicio
    AND m.dia <= p_fim
  GROUP BY m.dia
  ORDER BY m.dia ASC;
$$;

REVOKE ALL ON FUNCTION public.ml_ads_resumo_diario(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ml_ads_resumo_diario(uuid, date, date) TO authenticated, service_role;