# Gestão do Mercado Livre — contratos

Contratos das Edge Functions de gestão (Perguntas, Anúncios, Preço, Promoções, Melhorias, Mercado, Tendências e Publicidade) e das tabelas e RPCs que as telas leem. Projeto Supabase `uepfrcrlxaasvijxyqrg`; base das funções `https://uepfrcrlxaasvijxyqrg.supabase.co/functions/v1/`.

## Convenções

**Liberações individuais (atualizadas em 04/11/2026).** Somente as quatro contas master confirmadas podem aprovar ou revogar capacidades por `salvar_permissoes`. `minhas_permissoes` retorna `{master, legado, revisado, permissoes}`; `permissoes_do_usuario(p_user_id)` é exclusiva de master. Alterar exige visualizar. Usuários novos começam sem capacidades; existentes não revisados recebem o conjunto legado de suas funções anteriores, sem administração nova. Aprovar substitui atomicamente o conjunto e registra auditoria. As carteiras continuam limitando lojas para não-masters.

**Lista de integrações.** `ml_minhas_contas_status` mantém o contrato de retorno e exige `integracoes.visualizar`: masters recebem todas as contas, independentemente de `conectado_por`; demais usuários continuam vendo somente as contas conectadas por eles. Ordenação por criação e ID. Nunca retorna credenciais, somente presença e vencimento da autorização.

Consultas ML exigem a capacidade de leitura correspondente, e ações exigem `preco.alterar`, `publicidade.campanhas`, `publicidade.anuncios`, `promocoes.aplicar`, `promocoes.remover` ou `perguntas.responder`, além do acesso existente à conta. Prévia e confirmação verificam a capacidade; prévias anteriores sem metadados de Ads/promoção devem ser refeitas. Resposta sem liberação: 403 `{error: "Esta função não foi liberada pela conta master."}`. Importação exige `dados.importar`, atualização manual `integracoes.atualizar`, conexão `integracoes.conectar` e configurações `integracoes.configurar`. Rotinas usam o segredo validado, nunca JWT não verificado; o bootstrap público `setup-admin` está encerrado (403).

**Quem chama.** Toda função de gestão aceita `POST` com o JWT do usuário (`Authorization: Bearer <access_token>`) e confere `ml_pode_gerir_conta(account_id)` no servidor: consultor (`super_admin`, `admin`, `gerente` ou carteira atribuída) e conta dentro de `allowed_cust_ids`. As funções de leitura periódica também aceitam o cabeçalho `x-refresh-secret` (cron), sem JWT; nesse caso `account_id` é opcional e vale para todas as contas ativas.

**CORS.** `OPTIONS` responde 200 sem corpo, com `Access-Control-Allow-Origin: *` e os cabeçalhos `authorization, x-client-info, apikey, content-type, x-refresh-secret`.

**Erros.** O corpo de erro é sempre `{ "error": "mensagem em português" }`, exceto onde indicado. Códigos comuns:

| Código | Quando |
|---|---|
| 400 | Corpo inválido ou dado fora da regra |
| 401 | Sem login, login vencido ou segredo diferente |
| 403 | A pessoa não gerencia a conta, ou o anúncio/pergunta é de outra conta |
| 405 | Método diferente do aceito |
| 409 | Conta sem autorização do ML (token vencido), chave de envio já usada, envio em andamento, prévia ausente ou estado mudou |
| 422 | O ML recusou a escrita (mensagem traduzida e `codigo_ml` original) |
| 502 | O ML não respondeu ou respondeu erro na leitura |

**Chamadas ao ML.** Leitura com timeout de 8 s e até 3 tentativas em 429 e 5xx. Escrita repete só em 429; em 5xx ou timeout a função relê o estado no ML antes de dizer se foi feito.

### Ações em lote (prévia → confirmação)

`ml-price-action`, `ml-promotions-action` e `ml-ads-action` seguem o contrato de `supabase/functions/_shared/mlAcaoLote.ts`.

Prévia:

```json
{ "account_id": "uuid", "etapa": "previa", "idempotency_key": "8 a 100 caracteres", "...": "dados da ação" }
```

```json
{
  "etapa": "previa",
  "idempotency_key": "…",
  "linhas": [
    { "chave": "MLB123", "item_id": "MLB123", "titulo": "…", "antes": "R$ 89,90", "depois": "R$ 79,90", "aviso": "texto ou null", "bloqueio": "texto ou null" }
  ]
}
```

Confirmação (só a chave; o servidor usa o que gravou na prévia):

```json
{ "account_id": "uuid", "etapa": "confirmar", "idempotency_key": "a mesma da prévia" }
```

```json
{
  "etapa": "confirmar",
  "status": "concluido",
  "resultados": [
    { "chave": "MLB123", "item_id": "MLB123", "status": "feito", "mensagem": null, "codigo_ml": null }
  ]
}
```

- `status` da confirmação: `concluido`, ou `ja_feito` quando a mesma chave já foi confirmada (devolve os resultados guardados, sem enviar de novo).
- `status` de cada item: `feito`, `ja_feito`, `conflito` (mudou no ML desde a prévia; não enviou), `recusado` (o ML recusou ou não confirmou), `bloqueado` (bloqueio da prévia) e `nao_enviado` (acabou o tempo de 110 s antes do item).
- `aviso` não impede o envio; `bloqueio` impede só aquela linha.
- Cada item enviado grava uma linha em `ml_audit_log`; o pedido inteiro fica em `ml_action_requests`.
- Erros: 400 chave ou etapa inválida, "Nada para revisar"; 409 chave já usada em outra ação, prévia já existente para a chave, prévia ausente, envio em andamento, conta sem autorização.

## Funções

### Resumo limpo e Full — `ml-analise-loja`

- `modo: "diagnosticoExperiencia", item_ids: string[1..20], inicio, fim`: somente leitura, `correlacoes.visualizar`, visibilidade existente e confirmação individual de vendedor. Mesma validação de 30 dias UTC completos de diagnosticoResposta. Consulta sequencial `/reputation/items/{id}/purchase_experience/integrators`; retorno `{periodo,itens:[{item_id,disponivel,reclamacoes:null,atrasos:null}],coberturaCompleta:false,consultadoEm}`. Nível/estado ou janela não comprovada nunca vira contagem, taxa ou nota. Falhas ficam indisponíveis sem bloquear diagnóstico. Interface limita consulta à curva A de faturamento (fronteira 80% e empates existentes), lotes de 5 depois de construção/visitas, cache em memória de 24h. A amostra real não disponibilizou contagens; reclamações/atrasos permanecem bloqueados. Não segue redirecionamentos para domínios de terceiros com credencial nem retorna dados pessoais.
- Curva ABC acrescenta `experienciaPedidos:[{item_id,vendas,cancelamentos:number|null,reclamacoes:null,atrasos:null}]`, reutilizando a mesma coleta completa, sem novas buscas de pedidos. Vendas são pedidos pagos distintos, cancelamentos são pedidos cancelados distintos na coorte de criação; múltiplos itens cancelados tornam o vínculo null. Não são culpabilidade do vendedor, reembolso ou taxa oficial. Cliente só pontua experiência se todos os contadores na janela forem confirmados e houver ao menos 20 pedidos pagos; sem isso permanece null. A contagem parcial serve como evidência no detalhe, não aumenta confiança.

- `modo: "diagnosticoResposta", item_ids: string[1..20], inicio, fim`: exige a mesma capacidade `correlacoes.visualizar` e visibilidade de loja; confirma vendedor em `/items` antes das visitas. Janela ISO exata de 30 dias completos, anterior a hoje; 400 se inválida. GET `/items/visits?ids=...&date_from=...&date_to=...`, fallback individual com as mesmas datas, lotes sequenciais de 20. Retorna `{periodo:{inicio,fim},itens:[{item_id,visitas:number|null}],coberturaCompleta,consultadoEm}`; falhas/itens não confirmados ficam null, não zero. Sem pedidos brutos, compradores, IA, persistência ou escrita. O cliente reutiliza `pedidos` pagos da Curva ABC completa nas mesmas datas: conversão = pedidos/visitas, nunca unidades/visitas. Nota exige >=50 visitas e mediana positiva; referência é a amostra medida desta loja (taxas zero incluídas). Experiência permanece null; confiança mantém os pesos e limiares existentes.

- `modo: "diagnosticoConstrucao", item_ids: string[1..20]` (MLBs distintos): exige `correlacoes.visualizar` e visibilidade existente da loja. Somente GET, token próprio e vendedor confirmado por item; não consulta pedidos, IA ou concorrentes. `/items` em lote de 20 com fallback individual, atributos completos e `/categories/{id}/attributes` sequencial, cache de categoria 24 h limitado a 500 categorias; mesma reserva de tempo/retries da função. Retorna `{itens:[{item_id,preco,moeda,tipo,envio:{free_shipping,logistic_type}|null,fotos:[{id,max_size}]|null,atributos:[{id,name,value_name}]|null,categoria:[{id,name,tags:{required,catalog_required}}]|null}],indisponiveis:string[],coberturaCompleta,consultadoEm}`. Falha em item/dimensão não vira zero, lote de outra loja é recusado. Cliente percorre sequencialmente todos os MLBs do universo diagnosticado em lotes cacheados; exibe cobertura parcial se faltarem itens. Fotos usam apenas `max_size`; dimensão original incompleta suspende a nota. Ficha conta somente atributos da categoria; ausência da categoria suspende a nota. Preço atual em BRL alimenta apenas o aviso de exposição comercial; sem referência comparável não há nota de competitividade. Sem persistência ou alteração de anúncios; sem dados de compradores. 400 lote inválido; 502 loja do item não confirmada ou falha global; demais erros da guarda permanecem.

- `modo: "participacaoPromocoes", offset?: inteiro >=0`: exige `promocoes.visualizar` e a visibilidade existente da loja. Somente leitura, sem persistência ou alterações no ML. Varre catálogo ativo/pausado completo reutilizando `lerCatalogoAbc`, confirma vendedor e estado nos detalhes e consulta `/seller-promotions/items/{id}?app_version=v2` para cada anúncio, lotes de 20, concorrência 3 e orçamento 95 s por chamada. O cliente percorre offsets e exige o mesmo catálogo ordenado em todas as chamadas. Resposta não-array ou promoção inválida torna o anúncio indisponível; status started/active/pending/programmed contam, convites não. Deduplica tipo+promoção (oferta/tipo para promoções individuais sem ID). Retorna `{itens:[{item_id,titulo,status,promocoes:[{id,nome,status,inicio,fim}]}],catalogo,offset,proximo,universo,medidos,indisponiveis,coberturaCompleta,consultadoEm}`. Catálogo incompleto gera erro; item não medido nunca entra como zero. Lista fora de promoções fica suspensa em cobertura parcial; múltiplas são participações observadas, não descontos acumulados ou vendas atribuídas. Foto atual consultada em intervalo, não transação nem histórico.

- `modo: "curvaABC", dias: 7 | 30` (padrão 30): exige `correlacoes.visualizar` e visibilidade existente da loja. Coleta pedidos uma vez na janela UTC completa; exige total exato após deduplicação, totais estáveis em todas as páginas, vendedor confirmado e paginação subdividida sem corte em 10.000. Agrega apenas `paid` em BRL, quantidade inteira positiva × preço unitário em centavos; evidência ausente suspende a análise. Catálogo atual ativo/pausado por scan até página vazia, limite de 100 páginas por status e orçamento total da função; sem confirmação não há ABC definitiva. Vendidos hoje encerrados não são descartados. Detalhes atuais indisponíveis ficam null, com título do pedido ou MLB. Retorna `{ periodo, itens: [{mlb,titulo,sku,unidades,faturamentoCents,pedidos,ultimaVenda,status}], coberturaCompleta:true, catalogoCompleto:true, universoCatalogo, consultadoEm }`, sem compradores ou pedidos brutos e sem gravação. Ausência de última venda não é histórico de inatividade. Classificação pura em `src/lib/anuncio/curvaAbc.ts`: bases faturamento/unidades, cortes convencionais ajustáveis 80/95 pelo acumulado anterior; empates permanecem juntos, zeros fora da base. Faltas de cobertura retornam erro, nunca zero. Não calcula margem nem competitividade. `anterior: true` lê a janela de mesmo tamanho imediatamente anterior (mesmas regras), usada só para a tendência por anúncio. Detalhes atuais de um anúncio que o Mercado Livre recusar ficam null sem suspender a análise.

- Entrada: POST autenticado `{ cust_id: "ID numérico", modo: "resumo" | "full", inicio?, fim? }`. `resumo`, `vendas7d`, `vendas30d` e `cancelamentosMensais` aceitam duas datas ISO exatas, de 1 a 366 dias completos até ontem; datas ausentes preservam o padrão, datas inválidas ou fora do limite retornam 400 sem reancorar. Acesso pela visibilidade existente de `ml_sync_tema`, sem privilégio adicional do desenvolvedor.
- `vendas7d` e `vendas30d` aceitam `offset` opcional: com ele, os anúncios vêm em ordem estável de MLB, 300 por chamada, com `totalItens` e `offset`; sem ele, a resposta continua com todos os anúncios.
- Somente leitura do ML com token da própria conta e renovação compartilhada. Sem gravação de dados de negócio; retorna apenas agregados, nunca compradores ou pedidos brutos.
- Período padrão: 30 dias UTC completos. No painel, o Resumo consulta o intervalo confirmado em Ir e o anterior de mesma duração; cache inclui loja e ambas as datas. `cancelamentosMensais` com datas usa o mesmo cálculo BRL por pedidos, sem expandir a seleção para o mês inteiro; sem datas mantém o contrato mensal. Receita = soma de quantidade × preço em pedidos pagos, unidades separadas de pedidos; cancelamento = cancelados ÷ (pagos + cancelados). Outros status não entram. Datas de pedidos são normalizadas em UTC; total paginado e vendedor de cada pedido precisam ser confirmados. Visitas disponíveis só na janela recente permanecem null em datas históricas sem cobertura. Estados atuais (estoque, preço e reputação oficial) não ganham histórico artificial; Full preserva a janela financeira de 30 dias.
- Resumo: `{ periodo, anteriorPeriodo, atual, anterior, consultadoEm }`; totais incluem faturamento, pedidos, unidades, cancelados, ticket, visitas, conversao, taxaCancelamento e serie diária. Visitas/conversão ficam null se faltar qualquer dia da janela.
- `modo: "cancelamentosMensais", mes: "YYYY-MM"`: leitura de um mês-calendário UTC, mês corrente até ontem. Mantém a guarda de leitura e a loja visível; não grava pedidos. `/orders/search` sem filtro de status, pelo mês de criação, paginação exata subdividida por intervalo, deduplicação, total consistente e vendedor de cada pedido conferido. Retorna `{ periodo: {mes,inicio,fim,parcial}, faturamento, valorCancelado, pedidosPagos, cancelados, proporcao, valoresCompletos, coberturaCompleta: true, serie, fonte: "api", consultadoEm }`. `faturamento` e `valorCancelado` usam `total_amount` BRL, separados por status atual `paid`/`cancelled`; não alteram a definição dos modos antigos. Valor/moeda ausente torna a soma correspondente null. `proporcao = valorCancelado / faturamento` somente com faturamento positivo; zero cancelado comprovado é 0%, independentemente de variação. Não é taxa oficial de reputação, prejuízo líquido nem estorno. Erros de cobertura nunca retornam totais parciais; 400 mês inválido/futuro/sem dias completos. UI consulta mês selecionado e anterior, comparando meses parciais aos mesmos dias, sem combinar API com faturamento de planilhas.
- `modo: "campanhasDiagnostico"`: valida disponibilidade de `/orders/{id}/discounts` em até 20 pedidos pagos da primeira página dos 30 dias UTC completos, orçamento 75 s e timeout 5 s por desconto. Retorna `{ periodo, diagnostico, amostra: true, atribuicaoConfirmada: false, consultadoEm }`; contagens de leituras, identificadores presentes/reconhecidos e nomes de campos estritamente permitidos. Nunca retorna pedidos, IDs de vendas ou payloads de descontos. Correspondência local é apenas diagnóstico (até 1.000 ofertas atuais, não prova atribuição histórica). A amostra não é série diária nem total do período; 404 e falhas não significam desconto zero. Tela Oportunidades mostra a limitação sem fabricar gráfico.
- A leitura personalizada em Oportunidades usa `src/lib/campanhasLeitura.ts`, nome da conta visível, período e contagens retornadas. Explica cobertura da amostra e correspondências sem chamá-las de atribuição; não calcula desempenho, custo por venda ou causalidade a partir dessa amostra. Não usa IA para inferir identificadores ausentes.
- Full: `{ periodo, candidatos, universoVendido, limite: 20, consultadoEm, elegibilidadeFull: null }`. Até 20 anúncios vendidos, incluindo fulfillment, com MLB, título, SKU, estoque/status atuais, `logistica` e `estoqueFull` (available_quantity apenas quando fulfillment, não total físico), receita/unidades pagas, série diária completa, saúde, pendências ML e dimensões originais das fotos. Universo limitado explicitamente; pesos não são envio nem elegibilidade. Nota oficial de qualidade de estoque, benefícios de agenda e posições não confirmados; nunca substituídos por performance do anúncio. Cliente calcula cenários 7/10/15 dias e reposição para 28 dias após chegada com prazo explicitamente informado pelo usuário; sem prazo, não promete data de envio.
- Frontend usa quadprog para minimizar risco de oscilação da receita diária combinado à média, com pesos long-only que somam 100% e limite de 40% por anúncio (50% com dois). Só calcula com ao menos dois anúncios ativos com estoque e 30 datas alinhadas; alertas não inventam resolução ou lucro.
- Paginação compartilhada dos modos baseados em pedidos: intervalos são subdivididos quando excedem 1.000 pedidos (dias completos primeiro, depois segundos), sem offsets profundos nem corte em 10.000. Totais pai/filhos após deduplicação, páginas, IDs únicos, datas válidas e vendedor são confirmados; até seis páginas concorrentes, 4.096 novas leituras e prazo existente de 95 s. A busca usa envelope de um dia em cada ponta para diferenças de fuso; projeções continuam restritas às datas UTC exatas escolhidas, incluindo o anterior de mesma duração. Limites de tempo/leitura suspendem o resultado inteiro, nunca publicam soma parcial ou encurtam o período.
- Erros: 400 entrada inválida; 401 sem sessão; 403 sem loja visível; 404 desconectada; 409 autorização indisponível; 422 cobertura adicional não confirmada; 502 cobertura/leitura/tempo não confirmados. Volume acima de 10.000 não gera mais recusa automática.

### Notificações

- `ml_listar_notificacoes(p_historico=false, p_antes=null, p_antes_id=null)`: somente leitura, security-invoker e RLS existente; apenas avisos do próprio usuário e das contas autorizadas. Retorna id, account_id, tipo, titulo, corpo, lida_em, criado_em e alerta_ativo. Ativos são não lidos com criação há menos de 24 horas; no limite deixam de alertar, sem exclusão nem marcação de leitura. Histórico inclui registros lidos e encerrados, 30 por página, ordem criado_em/id decrescente com cursor duplo. Sem payload nem credenciais. Consultas do sino atualizam a cada minuto e carregam histórico somente ao abrir a aba. Avisos anteriormente apagados não são recuperáveis.

#### `ml-webhook`

URL a cadastrar no DevCenter. Pública (`verify_jwt = false`).

- Entrada: `POST` no formato oficial do ML: `{ resource, user_id, topic, application_id, attempts, sent, _id? }`.
- Saída: `200 "ok"` em menos de 500 ms, inclusive para avisos ignorados de propósito. `400 "invalid"` sem tópico, recurso, `application_id` ou `user_id`. `405` para outros métodos.
- Grava o aviso em `ml_webhook_events` e processa depois da resposta: tópicos `questions`, `items`, `public_offers`, `public_candidates` e `price_suggestion`. Pergunta vai para `ml_questions`, anúncio para `ml_listings`, e o aviso interno vai para `notifications` de quem tem a conta em `allowed_cust_ids` (exceto `items` e `price_suggestion`).
- Erros do ML ao buscar o recurso ficam em `ml_webhook_events` (`status = erro`, `erro`, `codigo_ml`), nunca no HTTP de volta.

#### `ml-webhook-reconcile`

- Entrada: `POST` com `x-refresh-secret`; corpo opcional `{ account_id? }`.
- Saída: `200 { contas: [{ account_id, ml_user_id, novas, duplicadas, erros }] }`.
- Erros: 401 segredo ausente ou diferente; 405.
- Lê `GET /missed_feeds?app_id=…` (histórico de 2 dias). Cron a cada 30 min.

### Perguntas

#### `ml-questions-sync`

- Entrada: `{ account_id }` com JWT, ou `x-refresh-secret` sem corpo.
- Saída: `200 { contas: [{ account_id, sem_resposta, recentes, revistas, erro }] }`.
- Erros: 401, 403, 405.
- Lê `/questions/search?seller_id=…&api_version=4` (todas as sem resposta até 1.000 e as 50 mais recentes) e relê em `/questions/{id}` as que estavam sem resposta e sumiram da lista. Cron a cada 6 h.

#### `ml-questions-answer`

Contrato próprio (uma pergunta por vez), com a mesma idempotência das ações em lote.

- Entrada: `{ account_id, question_id, texto (1–2000), idempotency_key, etapa: "previa" | "confirmar" }`. Na confirmação o texto precisa ser igual ao da prévia.
- Prévia: `200 { etapa: "previa", idempotency_key, antes: { status, resposta, pergunta, item_id }, depois: { status, resposta } }`.
- Confirmação: `200 { etapa: "confirmar", status: "respondida" | "ja_feito", pergunta }`.
- Erros: 400; 401; 403; 409 já respondida, pergunta mudou no ML, texto mudou, envio em andamento ou prévia ausente; 422 o ML recusou (`{ error, codigo_ml }`); 502.
- Relê `/questions/{id}` antes de enviar `POST /answers`; grava `ml_audit_log` e atualiza `ml_questions`.

### Anúncios

#### `ml-listings-sync`

- Entrada: `{ account_id }` com JWT, ou `x-refresh-secret`.
- Saída: `200 { contas: [{ account_id, total_ml, lidos, pendentes, removidos, erro }] }`. `pendentes > 0`: acabou o tempo; a próxima execução continua.
- Erros: 401, 403, 405.
- Lê `/users/{id}/items/search?search_type=scan` (ativos e pausados) e `/items?ids=` em lotes de 20; grava `ml_listings` (inclui `family_id` e `catalog_product_id`). Cron de hora em hora.

#### `ml-price-action` (lote)

- Prévia: `itens: [{ item_id, preco_novo }]` ou `item_ids: string[]` com `regra: { tipo: "valor" | "percentual" | "soma", valor }`. Até 50 anúncios.
- Bloqueia: automação de preços ativa, anúncio de outra conta, anúncio fora de ativo/pausado, preço igual. Avisa: queda de 20% ou mais.
- Confirmação: relê o item; anúncio com variações recebe o mesmo preço em todas (o ML apaga as variações omitidas).

### Promoções

#### `ml-promotions-sync`

- Entrada: `{ account_id, promotion_id? }` com JWT, ou `x-refresh-secret`. Com `promotion_id`, relê só os anúncios daquela promoção.
- Saída: `200 { contas: [{ account_id, promocoes, itens, pendentes, erro }] }`.
- Erros: 401, 403, 405.
- Lê `/seller-promotions/users/{id}` e `/seller-promotions/promotions/{id}/items` (status `active` e `paused`). Cron a cada 3 h.

#### `ml-promotions-item`

- Entrada: `{ account_id, item_id }` com JWT.
- Oportunidades: conta visível com `status=active` usa produtos de `ml_listings` (ativos/pausados, ordenação estável por vendidos/item_id), dez inicialmente e expansão de dez em dez. Cada produto consulta esta função em sequência; só `candidate`/`candidated` são campanhas elegíveis. Erros aparecem por produto, sem tratá-los como ausência de campanha. Preço/estoque são da cópia sincronizada; promoções são ao vivo. Sem conta ativa usa a planilha, dez produtos com expansão/recolhimento; nenhuma inferência de vendas atribuídas.
- Saída: `200 { item: { item_id, titulo, preco, status }, promocoes: [{ promotion_id, tipo, status, preco, preco_original, offer_id, min, max, sugerido, nome, inicio, fim, meli_pct, vendedor_pct, estoque_min, estoque_max, nome_tipo, preco_por, pode: { aderir, alterar, sair }, motivo_sair }] }`.
- Erros: 400, 401, 403, 502.

#### `ml-promotions-action` (lote)

- Prévia com `acao`:
  - `aderir`, `alterar`, `sair`: `itens: [{ item_id, promotion_type, promotion_id?, offer_id?, deal_price?, top_deal_price?, stock?, start_date?, finish_date? }]`, até 50, datas `YYYY-MM-DD`.
  - `cupom_criar`: `cupom: { name, sub_type: "FIXED_PERCENTAGE" | "FIXED_AMOUNT", fixed_percentage | fixed_amount, min_purchase_amount, max_purchase_amount?, start_date, finish_date, budget, partial_coupon_code? }`.
  - `cupom_excluir`: `promotion_id`.
- Regras por tipo em `_shared/mlPromocoes.ts`: quem define o preço, campos obrigatórios, se dá para alterar (`PUT` ou sair e entrar de novo) e se dá para sair depois de começar (oferta do dia e relâmpago não saem).

### Melhorias, mercado e tendências

#### `ml-market-access`

- Entrada: `{ account_id: UUID, grupo: "catalogo" | "concorrente" | "concorrente_app" | "proprio" }`, JWT e acesso à conta; exclusivo de `super_admin` ou `desenvolvedor`, sem ampliar a carteira.
- `concorrente_app` usa autorização de aplicativo para a busca fixa `pneu aro 15` (até três produtos) e duas leituras de visitas de uma oferta de terceiro, nos 30 dias UTC completos; não aceita IDs ou caminhos do cliente, nem lê pedidos ou retorna valores brutos. Resposta inclui `periodo`, `amostra`, `resultados` e conclusão; não calcula conversão.
- Saída: `{ verificado_em, grupo, amostra, resultados, chamadas, duracao_ms, limite_atingido, conclusao }`. Cada resultado inclui código fixo, caminho de GET, HTTP/status interno quando houver, situação, duração e somente presença de campos permitidos/contagem; nunca resposta bruta, tokens, compradores ou pedidos.
- Até 45s antes de iniciar nova consulta, timeout de 6s, sequência com intervalo, sem repetição; 429 interrompe as próximas consultas. Somente amostra de anúncios ativos sincronizados da conta, com propriedade relida no ML. Nenhuma escrita no ML ou em dados de negócio; renovação de autorização segue o helper existente.
- Erros: 400 entrada inválida/site, 401 sessão, 403 acesso/perfil, 405 método, 409 amostra/autorização, 500 falha controlada. Disponibilidade pontual não valida precisão de vendidos/estoque, receita, custo de frete ou cobertura histórica.
- Relatório da etapa 0 em `docs/ml-market-access.md`; não habilita monitoramento nem fases seguintes.

#### `ml-listing-improve`

- Entrada com JWT: `{ account_id, item_id, forcar?: boolean }`. Saída: `200 { status: "gerado" | "sem_mudanca", melhoria }` (`melhoria` é a linha de `ml_listing_improvements`). Sem `forcar`, devolve a análise guardada se o anúncio não mudou.
- Entrada com `x-refresh-secret`: `{ account_id? }`. Saída: `200 { contas: [{ account_id, analisados, com_ia, pendentes, erro }] }`. Cron de hora em hora, até os 10 ativos mais vendidos de cada conta por dia.
- Erros: 400, 401, 403, 502.
- Só sugere; não escreve no ML.

#### `ml-market-study`

- Entrada com JWT: `{ account_id, item_id, custo?: number, frete?: number }`.
- Saída: `200 { estudo }` (linha de `ml_market_studies`, com `resultado` contendo concorrência, quartis de preço, sinais, tarifa, margem e o parecer da IA em `ia`).
- Erros: 400, 401, 403, 404 anúncio não encontrado, 409, 502.
- Também grava os termos em alta lidos em `ml_trends_weekly`.

#### `ml-trends-sync`

- Entrada: `{ account_id }` com JWT, ou `x-refresh-secret` com `{ account_id? }`.
- Saída: `200 { semana, coletados, ja_coletados, pendentes, erros: string[] }`.
- Erros: 401, 403, 409.
- Coleta o Brasil e as 10 categorias mais vendidas da conta, só o que ainda falta na semana (segunda a domingo, São Paulo). Cron diário às 10h20 (UTC).

### Publicidade (Product Ads)

#### `ml-gestao-ads`: atribuição diária

- A consulta de campanhas sem `modo` também aceita `de` e `ate` exatos, com o mesmo limite de 90 dias completos e validação de ambas as datas; sem datas conserva `dias`. No painel, o filtro confirmado substitui seletores internos, e o período anterior tem igual duração. Intervalos indisponíveis retornam erro, nunca os últimos 30 dias como substituição.
- Entrada com JWT: `{ cust_id, modo: "atribuicao", de: "AAAA-MM-DD", ate: "AAAA-MM-DD" }`, até 90 dias UTC completos. Reutiliza `publicidade.visualizar`, visibilidade da loja e token próprio renovado, sem nova conexão nem escrita no ML.
- Saída: `{ periodo, usa_ads, completo, linhas_lidas, escopo: "campanhas_product_ads", serie: [{ data, receitaAds, receitaOrganica }], aviso }`. Métricas solicitadas: `total_amount` e `organic_units_amount` no endpoint oficial `campaigns/search` com `aggregation_type=DAILY`; só valores retornados e paginação completa podem formar a série. Ausência não é zero e nunca usa faturamento menos Ads.
- Escopo dos produtos de campanhas, não total orgânico da loja; prazo de 50s para iniciar GETs e paginação de até 10.000 linhas. Falha/limite devolve aviso e datas null; não expõe compradores, tokens ou corpos brutos. Erros 400 período, 401 sessão, 403 carteira/capacidade, 404 conexão, 409 token, 502 leitura inicial.

#### `ml-ads-sync`

- Entrada: `{ account_id }` com JWT, ou `x-refresh-secret` com `{ account_id? }`.
- Saída: `200 { janela, contas: [{ account_id, ml_user_id, status, anunciantes, campanhas, anuncios, dias_lidos, dias_pendentes, erros }] }`. `status`: `ativo`, `sem_product_ads`, `sem_token`, `erro`, `adiado`.
- Erros: 400 sem `account_id` com JWT, 401, 403, 405.
- Campanhas e anúncios a cada chamada; custos por campanha têm prioridade sobre histórico por anúncio. Retoma primeiro campanhas com datas/custos ausentes, depois as leituras mais antigas; falhas de paginação/gravação ou série incompleta impedem marcar a conta completa. Métrica por campanha até cada 20 h (lacunas ignoram a espera), por anúncio dia a dia via `ml_ads_dias_sync`. Janela de 90 dias; cron de hora em hora. `dias_pendentes` inclui campanhas interrompidas por tempo; ausência nunca vira zero.
- Erros e leituras parciais também gravam avisos controlados em `developer_alerts`, sem corpos de resposta ou tokens. Só o perfil `desenvolvedor` lê os diagnósticos; demais usuários recebem apenas estado genérico de atualização incompleta.
- GETs e paginação compartilham prazo absoluto de 80 s; operações de persistência têm timeout de até 5 s e reserva até 110 s. Páginas incompletas preservam linhas já lidas, mas não confirmam `ml_ads_dias_sync`; gravação de métricas e marcador precisam ter sucesso. Diagnósticos não iniciam após 100 s. Isso limita o trabalho, não garante disponibilidade da infraestrutura ou do ML.

#### `ml-ads-action` (lote)

Prévia com `tipo`:

| `tipo` | Corpo | O que faz no ML |
|---|---|---|
| `campanha_criar` | `campanha: { name, budget, strategy, status, roas_target }` (todos) | `POST …/advertisers/{adv}/product_ads/campaigns` |
| `campanha_editar` | `campaign_id`, `campanha: { name?, budget?, strategy?, status?, roas_target? }` | `PUT …/product_ads/campaigns/{id}` só com o que muda |
| `grupos_incluir` | `campaign_id`, `ad_group_ids: number[]` | `PUT …/product_ads/ad_groups/{id}` com `{ status: "active", campaign_id }` (inclui ou move) |
| `grupos_status` | `ad_group_ids`, `status: "active" \| "paused"` | `PUT …/product_ads/ad_groups/{id}` mantendo a campanha |
| `grupos_remover` | `ad_group_ids` | `DELETE …/product_ads/campaigns/{cid}/ad_groups/{id}` |

- `budget` é o orçamento médio diário em reais; `strategy`: `profitability`, `increase` ou `visibility`; `roas_target` de 1 a 35; `status`: `active` ou `paused`.
- Até 50 anúncios, enviados um a um.
- Avisos (não bloqueiam): orçamento mensal projetado acima de `meta_investimento_ads` × `faturamento_30d`; ACOS, ROAS, CTR, CPC ou TACOS de 30 dias fora dos limites; anúncio sem estoque ou pausado no ML.
- Bloqueios: nome repetido na conta, nada a mudar, anúncio já no estado pedido, anúncio fora de campanha (para ativar, pausar ou remover), anúncio que não está em `ml_ads_ads` da conta.
- Erros da prévia: 400 dados inválidos; 404 campanha não encontrada na conta; 409 conta sem Product Ads; 502 o ML não respondeu ao ler a campanha.
- Caminho: tenta `/advertising/{site}/…` e, só em 404, `/marketplace/advertising/{site}/…`. Campanhas usam `api-version: 2`.
- Depois de cada escrita atualiza `ml_ads_campaigns` ou `ml_ads_ads`; `ml_audit_log.acao` usa `ads.campanha_criar`, `ads.campanha_editar`, `ads.anuncio_incluir`, `ads.anuncio_mover`, `ads.anuncio_ativar`, `ads.anuncio_pausar` e `ads.anuncio_remover`.

### Configuração da conta

#### `ml-settings`

Só `super_admin`, `admin` ou `gerente` com a conta em `allowed_cust_ids`. Não chama o ML.

- `GET /ml-settings?account_id=<uuid>` → `200 { account_id, meta_investimento_ads, acos_alvo, margem_minima, alerta_acos, alerta_roas, alerta_ctr, alerta_cpc, alerta_tacos, atualizado_em }`.
- `PATCH { account_id, ...campos }` → `200` com o objeto gravado. Frações entre 0 e 1 (3% = `0.03`); `acos_alvo` e `margem_minima` aceitam `null`.
- Erros: 400 `{ erros: string[] }`, 401, 403, 404 conta não encontrada, 405.
- A tela Publicidade oferece configuração independente de TACOS, ACOS, ROAS, CTR, CPC e meta de investimento; envia somente campos editados, sem alterar campanhas/orçamentos. Exige `integracoes.configurar` além do acesso atual à conta. CORS permite `GET, PATCH, OPTIONS` para salvamento pelo navegador.

## Tabelas e RPCs

Todas com RLS ligada. Só as funções (service role) gravam; o usuário autenticado só lê, pelas políticas abaixo. "Consultor" = `ml_sou_consultor()`; "gerencia a conta" = `ml_pode_gerir_conta(account_id)`.

### Base e auditoria

| Tabela | Conteúdo | Leitura |
|---|---|---|
| `ml_settings` | Meta de investimento em Ads, ACOS alvo, margem mínima e limites de alerta, uma linha por conta (criada por gatilho) | gerencia a conta |
| `ml_action_requests` | Cada prévia e confirmação: ação, chave, status (`preview`, `processing`, `committed`, `failed`), linhas da prévia e resultados | gerencia a conta |
| `ml_audit_log` | Cada escrita enviada ao ML: ação, payload, resposta e código do ML | gerencia a conta |
| `ml_webhook_events` | Aviso bruto do webhook, recurso lido e status do processamento | ninguém (só funções) |
| `notifications` | Aviso interno por usuário (nova pergunta, convite de promoção…), com Realtime | o próprio usuário, se gerencia a conta |

### Perguntas e anúncios

| Tabela | Conteúdo | Leitura |
|---|---|---|
| `ml_questions` | Pergunta, anúncio, status, resposta e quem respondeu (Realtime) | gerencia a conta |
| `ml_listings` | Cópia dos anúncios ativos e pausados: título, SKUs, preço, estoque, vendidos, status, logística, frete grátis, catálogo, categoria, variações, `family_id`, `catalog_product_id` | gerencia a conta |
| `ml_listings_estado` | Última leitura completa: total no ML, lidos, pendentes | gerencia a conta |

### Promoções, melhorias e mercado

| Tabela | Conteúdo | Leitura |
|---|---|---|
| `ml_promotions` | Convites e campanhas da conta (tipo, status, datas, benefícios) | gerencia a conta |
| `ml_promotion_items` | Situação de cada anúncio em cada promoção (preço, oferta, limites, estoque) | gerencia a conta |
| `ml_listing_improvements` | Última análise de melhorias por anúncio: diagnóstico, texto da IA, nota de qualidade, achados | gerencia a conta |
| `ml_market_studies` | Cada estudo de mercado guardado, com resultado completo e contagem de sinais | gerencia a conta |
| `ml_trends_weekly` | Termos em alta por escopo (Brasil ou categoria) e semana | consultor |
| `ml_trends_coletas` | Uma linha por escopo e semana coletados | consultor |
| `ml_trend_categorias` | Categoria → escopo que tem termos em alta (até 2 níveis acima) | consultor |

### Publicidade

| Tabela | Conteúdo | Leitura |
|---|---|---|
| `ml_ads_estado` | Product Ads ativo ou não, última leitura | gerencia a conta |
| `ml_ads_advertisers` | Anunciante por site | gerencia a conta |
| `ml_ads_campaigns` | Campanhas: nome, status, estratégia, orçamento, ROAS alvo (e ACOS alvo antigo) | gerencia a conta |
| `ml_ads_ads` | Anúncios em Ads (Ad Groups): campanha, tipo (`ITEM`, `FAMILY`, `CATALOG`), id externo, status | gerencia a conta |
| `ml_ads_metrics_daily` | Métrica diária por campanha (`nivel = campanha`, `ad_group_id = 0`) e por anúncio, como a API mandou (ausência = null) | gerencia a conta |
| `ml_ads_dias_sync` | Dias de métrica por anúncio já lidos | ninguém (só funções) |

### Fonte externa usada pelas telas

`ml-sync-loja` aceita `{cust_id, tema: "envios"}` para atualizar apenas logística, com as mesmas permissões. Lê pedidos paginados (até 5.000, exige total exato), depois `/shipments/{shipping.id}` com `x-format-new: true`, token próprio e vendedor confirmado. Só pedidos `paid` em BRL entram no mix; não usa modalidade atual do anúncio. Consultas sequenciais até 500 envios únicos e 45s; falhas/ausências/prazo ficam em `sem_info`. `dados` de envios contém `mix`, `fonte: "shipments"`, `base` e `cobertura: {pedidos, identificados, nao_identificados, consultas, completa}`. Não retorna pedidos, IDs de pacotes nem dados do comprador. `cross_docking` = Coleta, `xd_drop_off` = Ponto de coleta; `drop_off` = Postagem em agência, sem afirmar Correios (transportadora não comprovada). Paginação incompleta grava erro do tema, nunca mix parcial de pedidos.

| Tabela | Conteúdo | Leitura |
|---|---|---|
| `ml_sync_tema` | Resumo por tema da `ml-sync-loja`; `tema = vendas` traz `dados.faturamento_30d`, usado no TACOS e na meta de investimento | carteira (`allowed_cust_ids`) |

### RPCs

**Resumos de carteira (28/11).** `indicadores_carteira(p_seller_ids)` mantém o contrato (data, seller_id, metrics, is_latest), com soma direta de volumes e média dos scores não nulos/não zero, sem expansão de cada registro em dezenas de pares JSON. `indicadores_diarios_resumo(p_seller_ids, p_inicio, p_fim)` é security-invoker, somente leitura, autenticado e RLS existente; até 31 dias inclusivos por janela e até 10.000 IDs. Retorna uma linha por loja com `totais`: linhas, gmv, itens, visitas, full, flex, ads, promo, clips, visMatch, visCheaper, visExpensive e contagens mGmv/mFull/mFlex/mAds/mPromo/mClips/mComp. Não inclui dias inexistentes, não completa cobertura com zeros nem mistura séries mensais. Cliente valida campos e pagina por seller_id; taxas e diagnósticos continuam nos cálculos existentes. As três janelas e os pedidos mensais são lidos em paralelo.

| RPC | Tipo | Retorno |
|---|---|---|
| `ml_sou_consultor()` | definer | `boolean`: a pessoa é consultor |
| `ml_pode_gerir_conta(p_account_id)` | definer | `boolean`: consultor e conta em `allowed_cust_ids` |
| `ml_contas_gerenciaveis()` | definer | `(id, ml_user_id, nickname, site_id)` das contas ativas que a pessoa gerencia |
| `ml_notificacao_lida(p_id)` | definer | marca a notificação da própria pessoa como lida |
| `ml_buscar_anuncios(p_account_id, p_termo, p_limite = 50)` | invoker | linhas de `ml_listings` por MLB, SKU (anúncio ou variação) ou palavras do título sem acento; até 200 |
| `ml_tendencias_escopos(p_account_id)` | invoker | `(escopo, nome, anuncios, vendidos)`: escopos de tendência ligados às categorias dos anúncios ativos |
| `ml_tendencias_cobertura(p_account_id, p_termos text[])` | invoker | `(termo, anuncios)`: anúncios ativos com todas as palavras (3+ letras) do termo no título |
| `ml_ads_painel_grupos(p_account_id, p_dias = 30)` | invoker | uma linha por anúncio em Ads: somas do período e do anterior (`custo`, `receita`, `cliques`, `impressoes`, `unidades`, `dias` e `*_ant`), anúncio representante (`item_id`, `thumbnail`, `link`, `preco`, `frete_gratis`, `logistica`), `anuncios`, `anuncios_ativos`, `estoque`, e a última análise (`qualidade_score`, `qualidade_nivel`, `fotos`, `fotos_abaixo_minimo`, `fotos_abaixo_recomendado`, `ficha_obrigatorios`, `achados_altos`, `analisado_em`). `p_dias` de 1 a 45 |

`ml_e_consultor(uuid)` e `ml_destinatarios_conta(uuid)` são só do service role.

## Teste de ponta a ponta

### Avisos operacionais privados

- `sou_desenvolvedor()` valida `user_roles` no servidor; o papel é adicional, sem novas permissões comerciais. A atribuição via cliente é bloqueada.
- `developer_alerts`: leitura só desenvolvedor; escrita direta só serviço. Retenção de 30 dias, consulta do painel até 200 registros, a cada 15 segundos.
- `registrar_aviso_painel(p_codigo, p_origem, p_duracao_ms?)`: usuário autenticado pode registrar apenas códigos/origens permitidos, sem texto livre; deduplicação de um minuto. Lentidão de chamadas de gestão medida a partir de 8 s.
- `reconhecer_aviso_desenvolvedor(p_id)`: só desenvolvedor marca ciente, sem alterar dados comerciais.
- `avisos_operacionais_existentes()`: só desenvolvedor; até 100 falhas de sincronização, webhook e rotinas dos últimos 7 dias, sem payloads brutos. Não classifica falhas como ataques; detecção de ataques não está conectada.

Roteiro e script: `scripts/ml-e2e.sh` (ver o cabeçalho do script). Cobre ler Ads, criar campanha pausada, editar, incluir, pausar e remover um anúncio, entrar e sair de uma promoção em um anúncio, receber uma pergunta pelo webhook e respondê-la.

- `ml-buscar-produtos` com `item_id`: além de `estatisticas` e `periodo` (30 dias UTC completos), retorna `detalhe: { status, estoque, saude, qualidade: { score, nivel, calculado_em, pendencias[] } | null }` lido de `/items/{id}` e `/item/{id}/performance`; ausência fica null.
- `ml-buscar-produtos` com `item_id` e `vendas_promocao: true`: exige `promocoes.visualizar` além do escopo existente; lê `/orders/{id}/discounts` dos pedidos pagos do anúncio (até 300, 45 s) e retorna `vendasPromocao: { porPromocao:[{id,tipo,pedidos,unidades,faturamento}], semDesconto, descontoSemPromocao, naoLidos, completo }`. Agrupamento exclusivo por pedido, centavos e deduplicação: cupom/cashback/oferta não multiplicam faturamento. IDs de fornecedor/campanha/oferta e prefixo OFFER não comprovam promoção. Só identidade explícita única `promotion_id` + `promotion_type` no desconto do item autoriza grupo; esse par não foi observado nas amostras reais nem confirmado como contrato documentado, portanto resultados reais permanecem sem vínculo. Mais de uma identidade fica sem atribuição única, sem rateio inventado. Detalhe sem item comprovado fica desconhecido; payload inválido e falha ficam em `naoLidos`, nunca zero. Participação atual não atribui vendas históricas. Regras em `_shared/mlVendasPromocao.ts`.
