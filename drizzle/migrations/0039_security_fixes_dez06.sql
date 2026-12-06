DROP POLICY IF EXISTS grupos_select_consultor_ou_dono ON public.grupos;
CREATE POLICY grupos_select_consultor_ou_dono ON public.grupos FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente') OR (dono_user_id = auth.uid() AND ativo));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (_user_id = auth.uid() OR auth.uid() IS NULL
          OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','super_admin')))
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

CREATE OR REPLACE FUNCTION public.alertas_inatividade_pendentes()
 RETURNS TABLE(user_id uuid, email text, ultimo_acesso timestamp with time zone, dias integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH u AS (
    SELECT p.user_id, p.email, max(s.last_seen_at) AS ult
    FROM profiles p LEFT JOIN user_sessions s ON s.user_id = p.user_id
    GROUP BY p.user_id, p.email
  )
  SELECT u.user_id, u.email, u.ult, floor(extract(epoch FROM now() - u.ult)/86400)::int
  FROM u
  WHERE auth.uid() = ANY(ARRAY['81efb362-7cd2-4a55-b095-33056d5c6231'::uuid,'bf4c7ed3-7f0e-453d-98ca-df850e9c9646'::uuid,'c41be23f-bd64-4515-87f5-827f67f67927'::uuid,'fd93c492-0d67-47ff-b52d-b3ea2b61f041'::uuid])
    AND u.ult IS NOT NULL
    AND u.ult < now() - interval '3 days'
    AND u.user_id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM alerta_inatividade_ciente c
      WHERE c.destinatario_id = auth.uid() AND c.usuario_inativo_id = u.user_id AND c.ultimo_acesso = u.ult
    )
  ORDER BY u.ult;
$function$;

CREATE OR REPLACE FUNCTION public.get_allowed_cust_ids()
 RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT allowed_cust_ids FROM public.user_access_control WHERE user_id = auth.uid() AND NOT must_change_password LIMIT 1),
    '{}'::text[]
  )
$function$;

CREATE POLICY senha_temporaria_trocada ON public.sellers_kpi AS RESTRICTIVE FOR SELECT TO authenticated
USING (NOT EXISTS (SELECT 1 FROM public.user_access_control c WHERE c.user_id = (SELECT auth.uid()) AND c.must_change_password));