CREATE OR REPLACE FUNCTION public.liberar_lojas_da_carteira()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE ator uuid := auth.uid();
BEGIN
  IF NEW.assigned_to IS NULL OR coalesce(cardinality(NEW.cust_ids),0) = 0 THEN RETURN NEW; END IF;
  -- Only masters (or server jobs) grant freely; others may only pass on stores they already hold, never to themselves.
  IF ator IS NOT NULL AND NOT public.is_super_admin() THEN
    IF ator = NEW.assigned_to OR NOT EXISTS (
      SELECT 1 FROM public.user_access_control c WHERE c.user_id = ator
        AND NEW.cust_ids::text[] <@ coalesce(c.allowed_cust_ids,'{}'::text[])) THEN
      RETURN NEW;
    END IF;
  END IF;
  UPDATE public.user_access_control u
  SET allowed_cust_ids = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(u.allowed_cust_ids,'{}'::text[]) || NEW.cust_ids::text[]) x), updated_at = now()
  WHERE u.user_id = NEW.assigned_to AND NOT (NEW.cust_ids::text[] <@ coalesce(u.allowed_cust_ids,'{}'::text[]));
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.liberar_lojas_da_carteira() FROM public, anon, authenticated;