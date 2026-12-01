# Opções para acelerar o painel

Medições anteriores com a sua conta (Londrina, navegador de teste, primeira abertura): Resumo ~10 s, Promoções ~25 s, Publicidade ~5 s, Reputação ~5 s. Logística, Preço e Qualidade ficam abaixo de 1,2 s, e voltar a uma seção já aberta leva ~1 s. O visual, as cores e o vidro são mantidos em todas as opções.

## 1. Promoções sem espera em fila (maior ganho)
- Hoje cada produto consulta suas promoções direto no Mercado Livre, de 2 a 3 s cada.
- Proposta: guardar o resultado por produto durante algumas horas e mostrar a tabela na hora, atualizando em segundo plano.
- Ganho esperado: de ~25 s para poucos segundos na primeira abertura do dia, e quase instantâneo depois.

## 2. Resumos prontos por loja
- Publicidade, Reputação e o resumo da loja são calculados a cada abertura.
- Proposta: a rotina de atualização que já roda a cada 15 min deixa esses resumos prontos, e a tela só lê o resultado.
- Ganho esperado: essas seções passam a abrir em ~1 s.

## 3. Abrir com o último dado salvo
- Mostrar imediatamente o último resultado guardado no aparelho, com o aviso "atualizando", e trocar pelos números novos quando chegarem.

## 4. Antecipar o próximo clique
- Começar a buscar a seção quando o mouse passa sobre ela no menu, e as lojas favoritas e mais acessadas de cada usuário logo ao entrar.

## 5. Tabelas e gráficos sob demanda
- Desenhar só as linhas visíveis das tabelas longas e os gráficos quando entram na tela.

## Ordem sugerida
1 → 2 → 3 → 4 → 5, medindo cada seção antes e depois com a mesma loja e o mesmo período.

## Detalhes técnicos
- 1: tabela de cache por (conta, MLB) com hora da leitura, gravada por `ml-promotions-item`; a tela lê o cache e revalida em segundo plano. A escrita no ML continua com leitura ao vivo antes de confirmar.
- 2: `ml-sync-loja` grava os agregados em `ml_sync_tema` com a janela padrão; períodos personalizados continuam indo ao vivo em `ml-analise-loja`/`ml-gestao-ads`.
- 3: incluir as chaves de `ml-analise-loja` e `ml-gestao-ads` na lista de agregados permitidos em `src/lib/cachePainel.ts`, respeitando a purga no logout e na troca de acesso.
- 4: `anteciparConsulta` no hover do `PainelSidebar`, e prefetch das lojas mais acessadas a partir de `user_sessions`.
- 5: virtualização nas tabelas de anúncios e promoções, e `IntersectionObserver` nos gráficos Recharts.
- Cada etapa roda `scripts/k6-publico.js` e as medições autenticadas.
