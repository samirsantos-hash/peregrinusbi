CREATE OR REPLACE FUNCTION public.ml_minhas_contas_status()
 RETURNS TABLE(account_id uuid, ml_user_id bigint, nickname text, site_id text, status text, token_expira_em timestamp with time zone, tem_token boolean, jobs_total integer, jobs_concluidos integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
SELECT a.id,a.ml_user_id,a.nickname,a.site_id,a.status,t.expires_at,t.id IS NOT NULL,coalesce(j.total,0)::int,coalesce(j.ok,0)::int
FROM public.ml_accounts a
LEFT JOIN LATERAL(SELECT id,expires_at FROM public.ml_tokens WHERE account_id=a.id AND is_current ORDER BY created_at DESC LIMIT 1)t ON true
LEFT JOIN LATERAL(SELECT count(*) total,count(*) FILTER(WHERE status='done') ok FROM public.sync_jobs WHERE account_id=a.id AND trilha='backfill')j ON true
WHERE public.tem_permissao('integracoes.visualizar') AND (public.is_super_admin() OR (a.conectado_por=auth.uid()
  AND EXISTS (SELECT 1 FROM public.user_access_control c WHERE c.user_id=auth.uid() AND a.ml_user_id::text = ANY (c.allowed_cust_ids))))
ORDER BY a.created_at DESC,a.id;
$function$;

DROP POLICY IF EXISTS "Assigned users can view portfolio" ON public.portfolios;
CREATE POLICY "Assigned users can view portfolio" ON public.portfolios FOR SELECT TO authenticated
USING (assigned_to = (SELECT auth.uid()) AND EXISTS (
  SELECT 1 FROM public.user_access_control c WHERE c.user_id = (SELECT auth.uid())
  AND portfolios.cust_ids::text[] <@ coalesce(c.allowed_cust_ids::text[], '{}')));

CREATE OR REPLACE FUNCTION public.limpar_carteiras_sem_acesso()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.portfolios p SET assigned_to = NULL
  WHERE p.assigned_to = NEW.user_id
    AND NOT (p.cust_ids::text[] <@ coalesce(NEW.allowed_cust_ids::text[], '{}'));
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.limpar_carteiras_sem_acesso() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS trg_limpar_carteiras_sem_acesso ON public.user_access_control;
CREATE TRIGGER trg_limpar_carteiras_sem_acesso AFTER UPDATE OF allowed_cust_ids ON public.user_access_control
FOR EACH ROW WHEN (OLD.allowed_cust_ids IS DISTINCT FROM NEW.allowed_cust_ids)
EXECUTE FUNCTION public.limpar_carteiras_sem_acesso();