CREATE OR REPLACE FUNCTION public.ml_listar_notificacoes(p_historico boolean DEFAULT false, p_antes timestamptz DEFAULT NULL, p_antes_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, account_id uuid, tipo text, titulo text, corpo text, lida_em timestamptz, criado_em timestamptz, alerta_ativo boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
 SELECT n.id, n.account_id, n.tipo, n.titulo, n.corpo, n.lida_em, n.criado_em,
        (n.lida_em IS NULL AND n.criado_em > now() - interval '24 hours') AS alerta_ativo
 FROM public.notifications n
 WHERE n.user_id = auth.uid()
 AND (p_historico OR (n.lida_em IS NULL AND n.criado_em > now() - interval '24 hours'))
 AND (p_antes IS NULL OR n.criado_em < p_antes OR (n.criado_em = p_antes AND p_antes_id IS NOT NULL AND n.id < p_antes_id))
 ORDER BY n.criado_em DESC, n.id DESC LIMIT 30;
$$;
REVOKE ALL ON FUNCTION public.ml_listar_notificacoes(boolean,timestamptz,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ml_listar_notificacoes(boolean,timestamptz,uuid) TO authenticated, service_role;
COMMENT ON FUNCTION public.ml_listar_notificacoes(boolean,timestamptz,uuid) IS 'Read-only, RLS-scoped notifications: unread alerts expire after 24 hours, history is retained. Keyset pagination, 30 rows. Expiration never marks read or deletes.';