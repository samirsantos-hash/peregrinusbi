# Modelo de alterações — visibilidade e espaços do painel

## Objetivo e limite desta etapa
Usar a extração do arquivo `oemsz26-design-system.zip` como referência para complementar o painel existente: melhorar leitura, diminuir excesso de vidro e aproveitar melhor os espaços. **Esta etapa entrega análise e proposta; não altera telas, dados, acessos ou serviços e não publica nada.**

## Resultado da extração com Extract DS
- O arquivo já é um catálogo pronto da marca demonstrativa **Moveflux**, com `design-system.html`, visão geral em `assets/overview/index.html` e uma área de componentes organizada em 11 grupos: tipografia, cores, fundos, superfícies, ícones, ações, status, controles, dados, linhas de lista e cartões.
- A referência usa HTML, scripts clássicos e recursos locais. Pela leitura da entrada, pode ser aberta por `file://`, sem conversão para servidor. Os caminhos locais de scripts, folhas de estilo, imagens e iframe conferidos existem.
- Estrutura principal: grade de 12 colunas, cartões menores agrupados, áreas de gráfico maiores e rótulo → valor → informação de apoio.
- Medidas observadas: espaçamento principal de 24 px, grupos internos de 16 px, preenchimentos de 20–24 px e cartões pequenos de 176 px de altura. Não é, portanto, uma referência compacta para copiar integralmente.
- Há fontes Inter, cinzas quentes, laranja, âmbar, roxo, fotografias esportivas, sombras em várias camadas e números demonstrativos. Esses elementos **não serão transportados para o painel**.
- O gráfico e os cronômetros têm comportamento de demonstração; não representam informações da plataforma. A referência não possui um modo escuro completo equivalente ao Peregrinus.
- A extração foi feita sem executar os scripts ou abrir navegador. A conferência de arquivos não comprova aparência, animações ou adaptação a telas pequenas.

## Diagnóstico do que já existe
- O Resumo já possui grades de indicadores e composição gráfico + informações laterais. Reaproveitar essa estrutura, sem criar outra navegação.
- Há regras existentes de quatro indicadores com largura útil suficiente e duas colunas em áreas menores; não tratar essa organização como novidade.
- Alguns cartões do resumo executivo têm altura mínima de 156 px, preenchimento de 20 px e intervalos de 12 px; cartões do funil têm mínimo de 164 px. Esses são candidatos à compactação, não medidas finais aprovadas.
- Os cartões da carteira têm rótulos de 11 px e notas/comparações de 10 px. Reduzir espaço não deve reduzir ainda mais esses textos.
- O vidro interno já foi parcialmente reduzido. A próxima intervenção deve revisar superfícies reais, não acrescentar outra camada de efeitos.
- Há muitas regras visuais sobrepostas. Uma implementação deverá adequar as regras do trecho escolhido, evitando acumular novos ajustes globais que disputem o resultado.

## Modelo proposto

| Área | Aproveitar da referência | Adequação ao Peregrinus |
|---|---|---|
| Indicadores | Hierarquia curta: rótulo, valor, apoio | Número em superfície branca, comparação existente legível e alturas por conteúdo |
| Organização | Grade modular e alinhamento de grupos | Quatro, três ou duas colunas conforme largura útil; uma quando o conteúdo não couber |
| Gráfico + diagnóstico | Área principal maior, apoio lateral menor | Manter curva e leitura existentes; empilhar em espaços estreitos |
| Superfícies | Separação clara entre área principal e detalhes | Vidro apenas na superfície externa necessária; interiores sem desfoque ou reflexo próprio |
| Linhas e status | Ícone, informação e ação alinhados | Status com texto/ícone, não só cor; sem excesso de cápsulas decorativas |
| Controles | Ações curtas e ícones reconhecíveis | Preservar seleção de loja, período e confirmação em **Ir** |

### Esboço da primeira etapa: Resumo
```text
Loja + período + Ir                   ações existentes
Título e período confirmado

Faturamento | Pedidos | Ticket | Indicador existente
      comparações e cobertura sem ocultar informação

Gráfico principal                    leitura/alertas
                                     existentes

Reputação e logística em grupos alinhados
Detalhes completos abaixo, sem vidro sobre vidro
```
O esboço indica distribuição, não novos indicadores ou mudanças nos cálculos. Se um indicador não estiver na tela atual, não será criado apenas para preencher a grade.

### Medidas iniciais para testar, não aplicar globalmente
- Preenchimento dos indicadores: 16 px; espaços internos: 8 px; entre indicadores: 12 px; entre grupos: 20 px.
- Rótulos e apoio: testar 12–14 px com bom contraste; números mantêm hierarquia e formatação atuais. Sem letras comprimidas.
- Retirar alturas mínimas excessivas apenas quando todo o conteúdo, comparação e cobertura permanecerem visíveis; cartões da mesma linha continuam alinhados.
- Dar prioridade a mais conteúdo visível, não a encolher números ou eliminar explicações necessárias.
- Manter raios existentes aprovados; não importar os cantos de 24 px da referência por padrão.

## Preservar sem exceção nesta proposta
- Marca, águia, tipografia vigente e navegação do painel; tela de acesso intacta.
- Fundo escuro verde sólido `#0D261C`, modo claro neutro e significados atuais das cores. Não reintroduzir degradê ambiental, névoa, laranja ou roxo.
- Dados reais, comparações existentes, datas, cobertura e estados de ausência. Não usar números ou textos esportivos da referência.
- Lojas autorizadas, permissões, consultas, cache e funções atuais. Selecionar loja/período continua sem aplicar a troca até **Ir**.
- Não importar as bibliotecas de demonstração do catálogo nem executar a substituição de textos ou manipulação de DOM do HTML dentro do React.

## Etapas após aprovação
1. **Piloto no Resumo:** adequar somente distribuição, tipografia, espaços e materiais do Resumo existente, em teste.
2. **Conferência:** comparar antes/depois com dados da mesma loja e período, nos dois temas, computador e celular; verificar leitura, cortes, sobreposições, menus e foco.
3. **Aprovação do piloto:** apresentar o resultado antes de estender a outras seções. Não construir uma nova área de componentes neste momento; o catálogo recebido já a contém.
4. **Expansão autorizada:** levar somente padrões aprovados para outras áreas, sem uniformizar gráficos ou análises que têm funções distintas.

## Validação e desempenho
- Antes da implementação, executar o teste público k6 previsto no projeto; ele não comprova velocidade do painel autenticado.
- Durante a implementação, manter os testes existentes das partes tocadas e conferir os registros de compilação.
- Medir a interação autenticada antes/depois sem misturar ganho de apresentação com tempo de consulta. Menos vidro pode reduzir custo de desenho, mas não há ganho de carregamento medido nesta análise.
- A implementação só estará conferida após abrir o Resumo real, aplicar loja/período em **Ir**, navegar, retornar e confirmar mesmos valores, datas e cobertura.
- **Nenhuma publicação está incluída, mesmo após aprovação do plano.**

## Detalhes técnicos
- Reutilizar `src/components/ds`, as composições atuais do Resumo e os tokens de `src/index.css`.
- Escopar o piloto ao Resumo; não modificar regras globais de fundo, autenticação, cálculos ou acesso.
- Revisar seletores e regras vigentes antes de alterar medidas; preferir ajustar a regra responsável a adicionar outra sobrescrita com `!important`.
- O catálogo extraído permanece referência independente. Não copiar seus scripts Tailwind, Chart.js, Lucide UMD, cronômetros ou números demonstrativos para o aplicativo.

## Decisão solicitada
Aprovar o modelo para executar **somente o piloto do Resumo em teste**, mantendo os demais lugares intactos e sem publicar.