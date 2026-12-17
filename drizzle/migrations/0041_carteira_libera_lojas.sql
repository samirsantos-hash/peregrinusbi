CREATE OR REPLACE FUNCTION public.liberar_lojas_da_carteira()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.assigned_to IS NOT NULL AND coalesce(cardinality(NEW.cust_ids),0) > 0 THEN
    UPDATE public.user_access_control u
    SET allowed_cust_ids = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(u.allowed_cust_ids,'{}'::text[]) || NEW.cust_ids::text[]) x), updated_at = now()
    WHERE u.user_id = NEW.assigned_to AND NOT (NEW.cust_ids::text[] <@ coalesce(u.allowed_cust_ids,'{}'::text[]));
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.liberar_lojas_da_carteira() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS trg_liberar_lojas_da_carteira ON public.portfolios;
CREATE TRIGGER trg_liberar_lojas_da_carteira AFTER INSERT OR UPDATE OF assigned_to, cust_ids ON public.portfolios
FOR EACH ROW EXECUTE FUNCTION public.liberar_lojas_da_carteira();