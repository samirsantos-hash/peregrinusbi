# Plano: acelerar a abertura do painel

## O que foi medido
- O servidor está de pé, sem falta de memória ou conexões (78% de memória, 22 de 60 conexões).
- As consultas mais demoradas na abertura:
  - "Qual é a data mais recente" nos indicadores diários e mensais leva 0,4–0,6 s em média e chega a 8 s. Não existe atalho (índice) só pela data, então a tabela inteira é ordenada.
  - A lista de lojas ordenada por nome leva 0,15 s por página e se repete muitas vezes (20 mil chamadas).
  - A lista de anúncios por loja leva 0,19 s por página por falta de atalho por loja + anúncio.
  - A leitura completa dos indicadores mensais leva 2,8 s em média.
- Os avisos do Mercado Livre gravam milhões de registros (2,3 milhões de entradas, 560 mil notificações) e disputam o mesmo servidor, deixando picos de 6–7 s.

## Etapas
1. **Atalhos no banco**: índice por data nos indicadores diários e mensais, por nome nas lojas e por loja + anúncio nos anúncios. Medir antes e depois.
2. **Data mais recente sem varrer a tabela**: uma função pequena que devolve só a última data, usada no lugar da busca ordenada.
3. **Menos repetição**: guardar a lista de lojas e a última data no cache do navegador já existente (24 h, limpo ao sair) e buscar de novo só em segundo plano.
4. **Indicadores mensais só da loja e período escolhidos** ao clicar "Ir", em vez da leitura completa.
5. **Avisos do Mercado Livre mais leves**: apagar registros processados com mais de 30 dias e juntar notificações repetidas, reduzindo a disputa com o painel.
6. **Conferência**: teste de carga antes, medição da abertura com login (meta: abaixo de 2 s com cache) e nova leitura das consultas lentas. Nada é publicado.

## Detalhes técnicos
- Migração: `CREATE INDEX` em `sellers_kpi_daily(data DESC)`, `sellers_kpi(data DESC)`, `sellers(nickname, cust_id)`, `ml_listings(account_id, item_id)`.
- RPC `security invoker` `ultima_data_kpi()` com `max(data)`, respeitando RLS.
- `fetchAllRows` continua com ordem estável; páginas passam a usar os novos índices.
- Retenção de `ml_webhook_events` por cron diário; dedupe em `notifications` por (user_id, tipo, chave) em janela curta.
- Se após as etapas a memória seguir alta, avaliar aumentar o tamanho do servidor do Lovable Cloud.
