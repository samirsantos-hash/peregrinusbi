# Catálogo oemsz26 completo, só na aba Resumo (teste)

## Objetivo
Mostrar a aba Resumo exatamente com as regras do catálogo enviado, para comparar com o visual aprovado. As outras abas e o site oficial não mudam. Nada será publicado.

## O que muda na aba Resumo
- Cores do catálogo: fundo claro em tons cinza-pedra (#FAFAF9, #F5F5F4), bordas #E7E5E4, texto #1C1917 / #57534E / #78716C, destaque âmbar #F59E0B com fundo #FEF3C7, positivo #D1FAE5.
- Fonte Inter no lugar de DM Sans, mantendo os números alinhados.
- Cartões lisos, sem vidro nem desfoque, com borda fina e sombra leve como no catálogo.
- Cantos, espaços e hierarquia dos títulos iguais aos do catálogo.
- Gráficos com as cores do catálogo.
- Números, cálculos, filtros e textos continuam iguais.

## Como desfazer
Um único interruptor liga ou desliga o visual do catálogo. Desligado, o Resumo volta ao visual aprovado.

## Detalhes técnicos
- Escopo `.resumo-catalogo-oemsz` aplicado na raiz do Resumo, controlado por uma constante em `src/config`.
- Tokens próprios em `src/index.css`, dentro do escopo, sem alterar `:root`, `.dark` nem `html.light`; Inter carregada só para esse escopo.
- Sobrescreve `--panel-*`, `--chart-*` e o `backdrop-filter` dos cartões apenas dentro do escopo.
- Exceção registrada na memória como teste temporário, sem revogar as regras de paleta, fonte e vidro.
- Conferência no navegador local com dados de exemplo; build sem erros. Sem publicação.
