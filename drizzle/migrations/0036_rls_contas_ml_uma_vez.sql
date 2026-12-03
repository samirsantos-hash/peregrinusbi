CREATE OR REPLACE FUNCTION public.ml_contas_geriveis()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  select a.id from public.ml_accounts a
  where public.ml_e_consultor(auth.uid()) and (
    public.has_role(auth.uid(), 'super_admin')
    or exists (select 1 from public.user_access_control c
               where c.user_id = auth.uid() and a.ml_user_id::text = any (c.allowed_cust_ids)));
$$;
REVOKE ALL ON FUNCTION public.ml_contas_geriveis() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ml_contas_geriveis() TO authenticated, service_role;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ml_action_requests','ml_ads_ads','ml_ads_advertisers','ml_ads_campaigns','ml_ads_estado','ml_ads_metrics_daily','ml_listing_improvements','ml_listings','ml_listings_estado','ml_market_studies','ml_promotion_items','ml_promotions','ml_questions','ml_settings'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (account_id IN (SELECT public.ml_contas_geriveis()))', t || '_select', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS ml_audit_log_select ON public.ml_audit_log;
CREATE POLICY ml_audit_log_select ON public.ml_audit_log FOR SELECT TO authenticated
  USING (account_id IS NOT NULL AND account_id IN (SELECT public.ml_contas_geriveis()));

DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (account_id IS NULL OR account_id IN (SELECT public.ml_contas_geriveis())));