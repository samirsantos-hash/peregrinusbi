# Painel 2027 em página separada de teste

## O que muda
- Novo endereço `/painel-2027`, só para ver o Painel 2027 com os dados fictícios do arquivo.
- A página inicial, o login e todas as abas do painel real continuam iguais.
- A página exige login, como o resto do painel, para não ficar aberta ao público.
- Nada é publicado.

## Atenção: o arquivo veio incompleto
O arquivo cita seis arquivos de código, mas só traz o primeiro (os dados fictícios), cortado no meio da tabela "Top anúncios". Se você enviar o arquivo completo, eu copio os seis exatamente como estão. Se não, monto a página a partir da descrição da estrutura:
- Fundo `#5F6E84`, moldura `#F2F5FA` com linhas verticais
- Topo: logo em texto, menu em pílula (VISÃO GERAL, VENDAS, ADS, ESTOQUE, REPUTAÇÃO), botão "Exportar relatório"
- Destaque: busca de loja por nickname ou Cust ID, calendário de período, 4 KPIs e cartão escuro de Product Ads (440 px)
- Meio: gráfico "Realizado x projetado" em SVG, largura total, com linha tracejada e curva de variação em %
- Base: tabela "Top anúncios" em largura total
- Rodapé
- Fonte DM Sans; largura de referência de 1600 px, reduzida proporcionalmente em telas menores

## Detalhes técnicos
- Arquivos em `src/components/peregrinus/` (data.ts, Painel2027.tsx, CSS próprio sem Tailwind, gráfico SVG puro), CSS escopado na classe raiz para não afetar o painel.
- Rota `/painel-2027` em `src/App.tsx` dentro de `ProtectedRoute`, carregada sob demanda.
- Sem banco, sem chamadas ao servidor; busca e calendário só guardam a escolha em estado local.
- Conferência no navegador com captura de tela; regra registrada no AGENTS.md.
