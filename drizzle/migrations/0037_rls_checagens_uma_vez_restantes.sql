ALTER POLICY ml_trends_weekly_select ON public.ml_trends_weekly USING ((SELECT public.ml_sou_consultor()));
ALTER POLICY ml_trends_coletas_select ON public.ml_trends_coletas USING ((SELECT public.ml_sou_consultor()));
ALTER POLICY "Admins manage ghost backup" ON public.live_listings_backup_20260113_ghost USING ((SELECT public.is_admin()));
ALTER POLICY developer_only_read ON public.developer_alerts USING ((SELECT public.sou_desenvolvedor()));
ALTER POLICY pedido_leitura ON public.multilojas_pedido USING ((SELECT public.ml_pode_ver_rede()) OR ((SELECT public.has_role((SELECT auth.uid()), 'gestor_loja'::app_role)) AND loja_id IN (SELECT public.ml_lojas_do_usuario())));
ALTER POLICY pedido_escrita ON public.multilojas_pedido USING ((SELECT public.ml_pode_carregar()));
ALTER POLICY "cart_base_vendedores scoped read" ON public.cart_base_vendedores USING ((SELECT public.is_admin()) OR (cust_id)::text = ANY ((SELECT public.get_allowed_cust_ids())::text[]));
ALTER POLICY "user reads own sessions" ON public.user_sessions USING ((SELECT auth.uid()) = user_id);