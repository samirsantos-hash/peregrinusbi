CREATE INDEX IF NOT EXISTS idx_skd_data_desc ON public.sellers_kpi_daily (data DESC);
CREATE INDEX IF NOT EXISTS idx_sellers_kpi_data_desc ON public.sellers_kpi (data DESC);
CREATE INDEX IF NOT EXISTS idx_sellers_nickname_cust ON public.sellers (nickname, cust_id);
CREATE INDEX IF NOT EXISTS idx_sellers_nickname_id ON public.sellers (nickname, id);
CREATE INDEX IF NOT EXISTS idx_ml_listings_conta_item ON public.ml_listings (account_id, item_id);
CREATE INDEX IF NOT EXISTS idx_notifications_conta_tipo ON public.notifications (account_id, tipo, criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_ml_webhook_events_recebido ON public.ml_webhook_events (recebido_em);

SELECT cron.schedule(
  'ml-webhook-retencao-30d',
  '45 4 * * *',
  $$DELETE FROM public.ml_webhook_events WHERE status IN ('processado','ignorado','erro') AND recebido_em < now() - interval '30 days'$$
);