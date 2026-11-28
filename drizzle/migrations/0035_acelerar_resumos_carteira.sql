CREATE OR REPLACE FUNCTION public.indicadores_diarios_resumo(p_seller_ids uuid[], p_inicio date, p_fim date)
RETURNS TABLE(seller_id uuid, totais jsonb)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF p_inicio IS NULL OR p_fim IS NULL OR p_fim < p_inicio OR p_fim-p_inicio > 30 OR cardinality(p_seller_ids) > 10000 THEN
  RAISE EXCEPTION 'Intervalo diário inválido' USING ERRCODE='22023';
 END IF;
 RETURN QUERY SELECT k.seller_id,jsonb_build_object(
 'linhas',count(*),'gmv',coalesce(sum(k.tgmv_lc),0),'itens',coalesce(sum(k.tsi),0),'visitas',coalesce(sum(k.visits),0),
 'full',coalesce(sum(k.tgmv_lc_full),0),'flex',coalesce(sum(k.tgmv_lc_flex),0),'ads',coalesce(sum(k.tgmv_lc_pads),0),
 'promo',coalesce(sum(k.cdp_tgmv_lc),0),'clips',coalesce(sum(k.tgmv_lc_clips),0),
 'visMatch',coalesce(sum(k.visits_match),0),'visCheaper',coalesce(sum(k.visits_cheaper),0),'visExpensive',coalesce(sum(k.visits_expensive),0),
 'mGmv',count(k.tgmv_lc),'mFull',count(k.tgmv_lc_full),'mFlex',count(k.tgmv_lc_flex),'mAds',count(k.tgmv_lc_pads),
 'mPromo',count(k.cdp_tgmv_lc),'mClips',count(k.tgmv_lc_clips),
 'mComp',count(*) FILTER(WHERE k.visits_match IS NOT NULL AND k.visits_cheaper IS NOT NULL AND k.visits_expensive IS NOT NULL))
 FROM public.sellers_kpi_daily k
 WHERE k.seller_id=ANY(p_seller_ids) AND k.data>=p_inicio AND k.data<=p_fim
 GROUP BY k.seller_id;
END; $$;
REVOKE ALL ON FUNCTION public.indicadores_diarios_resumo(uuid[],date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.indicadores_diarios_resumo(uuid[],date,date) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.indicadores_carteira(p_seller_ids uuid[])
RETURNS TABLE(data date,seller_id uuid,metrics jsonb,is_latest boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
WITH scoped AS MATERIALIZED (SELECT k.* FROM public.sellers_kpi k WHERE k.seller_id=ANY(p_seller_ids)), monthly AS (
 SELECT k.data,jsonb_build_object(
 'gmv_lc',sum(coalesce(k.gmv_lc::numeric,0)),'tsi',sum(coalesce(k.tsi::numeric,0)),
 'tgmv_lc',sum(coalesce(k.tgmv_lc::numeric,0)),'inv_pads',sum(coalesce(k.inv_pads::numeric,0)),
 'tgmv_lc_pads',sum(coalesce(k.tgmv_lc_pads::numeric,0)),'tsi_pads',sum(coalesce(k.tsi_pads::numeric,0)),
 'tgmv_lc_full',sum(coalesce(k.tgmv_lc_full::numeric,0)),'tgmv_lc_flex',sum(coalesce(k.tgmv_lc_flex::numeric,0)),
 'tsi_flex',sum(coalesce(k.tsi_flex::numeric,0)),'gmv_lc_m1',sum(coalesce(k.gmv_lc_m1::numeric,0)),
 'cdp_tgmv_lc',sum(coalesce(k.cdp_tgmv_lc::numeric,0)),'cdp_tsi',sum(coalesce(k.cdp_tsi::numeric,0)),
 'visits',sum(coalesce(k.visits::numeric,0)),'visits_expensive',sum(coalesce(k.visits_expensive::numeric,0)),
 'visits_match',sum(coalesce(k.visits_match::numeric,0)),'visits_cheaper',sum(coalesce(k.visits_cheaper::numeric,0)),
 'visitas_clips',sum(coalesce(k.visitas_clips::numeric,0)),'si_clips',sum(coalesce(k.si_clips::numeric,0)),
 'orders_clips',sum(coalesce(k.orders_clips::numeric,0)),'tgmv_lc_clips',sum(coalesce(k.tgmv_lc_clips::numeric,0)),
 'sellers_clips_publi',sum(coalesce(k.sellers_clips_publi::numeric,0)),
 'score_photo',avg(nullif(k.score_photo::numeric,0)),'score_title',avg(nullif(k.score_title::numeric,0)),
 'score_oferta_final',avg(nullif(k.score_oferta_final::numeric,0)),'score_caracteristica_final',avg(nullif(k.score_caracteristica_final::numeric,0)),
 'score_qualidade_final',avg(nullif(k.score_qualidade_final::numeric,0)),'score_final_full',avg(nullif(k.score_final_full::numeric,0)),
 'score_final_pads',avg(nullif(k.score_final_pads::numeric,0)),'rep_claims_rate',avg(nullif(k.rep_claims_rate::numeric,0)),
 'rep_delayed_ht_rate',avg(nullif(k.rep_delayed_ht_rate::numeric,0)),'rep_cancellations_rate',avg(nullif(k.rep_cancellations_rate::numeric,0)),
 'pontuacao_ipi',avg(nullif(k.pontuacao_ipi::numeric,0)),'pontuacao_ll_gtin',avg(nullif(k.pontuacao_ll_gtin::numeric,0)),
 'min_price_rival',avg(nullif(k.min_price_rival::numeric,0)),'bpc',avg(nullif(k.bpc::numeric,0)),
 'll_pictures_score',avg(nullif(k.ll_pictures_score::numeric,0)),'ll_title_score',avg(nullif(k.ll_title_score::numeric,0)),
 'll_tech_specs_score',avg(nullif(k.ll_tech_specs_score::numeric,0)),'ll_description_score',avg(nullif(k.ll_description_score::numeric,0)),
 'll_price_score',avg(nullif(k.ll_price_score::numeric,0)),'ll_stock_availability_score',avg(nullif(k.ll_stock_availability_score::numeric,0)),
 'll_free_shipping_score',avg(nullif(k.ll_free_shipping_score::numeric,0)),'ll_promotions_score',avg(nullif(k.ll_promotions_score::numeric,0))) AS metrics
 FROM scoped k GROUP BY k.data
),latest AS (SELECT DISTINCT ON(k.seller_id) k.* FROM scoped k ORDER BY k.seller_id,k.data DESC,k.id DESC)
SELECT m.data,NULL::uuid,m.metrics,false FROM monthly m
UNION ALL SELECT k.data,k.seller_id,to_jsonb(k),true FROM latest k;
$$;