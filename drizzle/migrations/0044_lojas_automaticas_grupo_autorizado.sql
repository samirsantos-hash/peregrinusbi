CREATE TABLE public.lojas_acesso_automatico (
 user_id uuid PRIMARY KEY,
 autorizado_em timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.lojas_acesso_automatico FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.lojas_acesso_automatico TO service_role;
ALTER TABLE public.lojas_acesso_automatico ENABLE ROW LEVEL SECURITY;
CREATE POLICY servidor_gerencia_lojas_automaticas ON public.lojas_acesso_automatico FOR ALL TO service_role USING (true) WITH CHECK (true);
INSERT INTO public.lojas_acesso_automatico(user_id) VALUES
 ('94f1acfb-88fc-42df-a808-206726c1667a'),
 ('06670955-5a7c-48b4-a064-873120a8d007'),
 ('6f9fe5b3-2ba9-457b-8a3e-9599a5ddda2e'),
 ('1098e3cd-b2e0-4751-8d11-f0d3d5d1ba08'),
 ('9ef8b0c2-4061-4233-9f6a-e1f6da7566cd');
CREATE FUNCTION public.liberar_novas_lojas_automaticas() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE novas text[];
BEGIN
 SELECT array_agg(DISTINCT cust_id) INTO novas FROM novas_lojas WHERE cust_id IS NOT NULL;
 IF novas IS NULL THEN RETURN NULL; END IF;
 UPDATE public.user_access_control u
 SET allowed_cust_ids = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(u.allowed_cust_ids, '{}'::text[]) || novas) x ORDER BY x), updated_at = now()
 WHERE EXISTS (SELECT 1 FROM public.lojas_acesso_automatico a WHERE a.user_id=u.user_id)
 AND NOT (novas <@ coalesce(u.allowed_cust_ids, '{}'::text[]));
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.liberar_novas_lojas_automaticas() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.liberar_novas_lojas_automaticas() TO service_role;
CREATE TRIGGER trg_liberar_novas_lojas_automaticas AFTER INSERT ON public.sellers REFERENCING NEW TABLE AS novas_lojas FOR EACH STATEMENT EXECUTE FUNCTION public.liberar_novas_lojas_automaticas();
CREATE TRIGGER trg_atualizar_lojas_automaticas AFTER UPDATE ON public.sellers REFERENCING NEW TABLE AS novas_lojas FOR EACH STATEMENT EXECUTE FUNCTION public.liberar_novas_lojas_automaticas();