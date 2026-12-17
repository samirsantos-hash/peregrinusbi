CREATE TABLE public.ml_promocoes_item_cache (
  account_id uuid NOT NULL REFERENCES public.ml_accounts(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  resposta jsonb NOT NULL,
  lido_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, item_id)
);
GRANT ALL ON public.ml_promocoes_item_cache TO service_role;
ALTER TABLE public.ml_promocoes_item_cache ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.ml_promocoes_item_cache IS 'Última leitura de promoções por anúncio; só as funções do servidor leem e gravam.';