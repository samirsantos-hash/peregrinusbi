\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE acessos_antes AS SELECT user_id, allowed_cust_ids FROM public.user_access_control;
CREATE TEMP TABLE papeis_antes AS SELECT * FROM public.user_roles;
INSERT INTO public.sellers(cust_id,nickname) VALUES
 ('999999999991201','TESTE AUTOMACAO 1'),
 ('999999999991202','TESTE AUTOMACAO 2');
DO $$
DECLARE email text; uid uuid;
BEGIN
 FOREACH email IN ARRAY ARRAY[
 'eduarda.melo@ecomconsult.com.br',
 'rafaella.candoia@ecomconsult.com.br',
 'vitoria.ribeiro@ecomconsult.com.br',
 'nathalie.santos@ecomconsult.com.br',
 'lucas.rafael@ecomconsult.com.br'] LOOP
  SELECT user_id INTO STRICT uid FROM public.user_access_control WHERE lower(user_email)=email;
  IF NOT EXISTS(SELECT 1 FROM public.user_access_control WHERE user_id=uid
   AND ARRAY['999999999991201','999999999991202'] <@ allowed_cust_ids) THEN
   RAISE EXCEPTION 'Novas lojas não liberadas para %',email;
  END IF;
  PERFORM set_config('request.jwt.claim.sub',uid::text,true);
  IF NOT (ARRAY['999999999991201','999999999991202'] <@ public.get_allowed_cust_ids()) THEN
   RAISE EXCEPTION 'Leitura real do escopo não retornou novas lojas para %',email;
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.user_access_control u JOIN acessos_antes a USING(user_id)
  WHERE NOT EXISTS(SELECT 1 FROM public.lojas_acesso_automatico b WHERE b.user_id=u.user_id)
  AND u.allowed_cust_ids IS DISTINCT FROM a.allowed_cust_ids) THEN
  RAISE EXCEPTION 'Acesso de pessoa fora do grupo alterado';
 END IF;
 IF EXISTS((SELECT * FROM public.user_roles EXCEPT SELECT * FROM papeis_antes)
  UNION ALL (SELECT * FROM papeis_antes EXCEPT SELECT * FROM public.user_roles)) THEN
  RAISE EXCEPTION 'Papéis alterados';
 END IF;
 IF EXISTS(SELECT 1 FROM public.user_access_control u JOIN acessos_antes a USING(user_id)
  WHERE NOT(coalesce(a.allowed_cust_ids,'{}'::text[]) <@ u.allowed_cust_ids)) THEN
  RAISE EXCEPTION 'Liberações anteriores perdidas';
 END IF;
END $$;
-- O caminho de atualização/upsert também deve liberar o identificador novo.
UPDATE public.sellers SET cust_id='999999999991203' WHERE cust_id='999999999991202';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.user_access_control u JOIN public.lojas_acesso_automatico a USING(user_id)
  WHERE '999999999991203'=ANY(u.allowed_cust_ids)) <> 5 THEN
  RAISE EXCEPTION 'Atualização não liberou para os cinco beneficiários';
 END IF;
 IF EXISTS(SELECT 1 FROM public.user_access_control u WHERE cardinality(u.allowed_cust_ids)
  <> (SELECT count(DISTINCT x) FROM unnest(u.allowed_cust_ids) x)) THEN
  RAISE EXCEPTION 'Liberações duplicadas';
 END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN
  INSERT INTO public.lojas_acesso_automatico(user_id) VALUES(gen_random_uuid());
  RAISE EXCEPTION 'Navegador conseguiu autorizar acesso automático';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
RESET ROLE;
ROLLBACK;
\echo 'PASS: cinco contas, leitura de escopo, demais usuários, papéis, preservação, atualização, deduplicação e proteção do cadastro; dados de teste descartados.'