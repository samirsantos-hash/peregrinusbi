/** Menu rápido do topo: cada seção e as subseções da lista suspensa. */
export type Item = { id: string; nome: string; desc: string; permissao: string };
const i = (id: string, nome: string, desc: string, permissao: string): Item => ({ id, nome, desc, permissao: `${permissao}.visualizar` });

export const VISTAS = [
  { id: "geral", nome: "Visão geral", itens: [
    i("placar", "Placar", "Os indicadores principais", "resumo"),
    i("causa", "Realizado x projetado", "Evolução mês a mês", "resumo"),
    i("acao", "O que fazer agora", "Alertas e próximos passos", "resumo")] },
  { id: "vendas", nome: "Vendas", itens: [
    i("faturamento", "Faturamento geral", "Total e evolução mensal", "resumo"),
    i("funil", "Funil e conversão", "Visitas, pedidos e pagos", "resumo"),
    i("anuncios", "Anúncios", "Os que mais faturam", "resumo"),
    i("cancelamentos", "Cancelamentos", "Pedidos cancelados", "resumo")] },
  { id: "ads", nome: "Ads", itens: [
    i("visao", "Visão geral de Ads", "Investimento, ROAS e ACOS", "publicidade"),
    i("funil", "Funil e conversão", "Impressões, cliques e vendas", "publicidade"),
    i("campanhas", "Campanhas", "Lista e edição", "publicidade"),
    i("patrocinados", "Anúncios patrocinados", "Desempenho por anúncio", "publicidade")] },
  { id: "estoque", nome: "Estoque", itens: [
    i("visao", "Visão do estoque", "Unidades e cobertura", "logistica"),
    i("ruptura", "Ruptura e reposição", "O que repor primeiro", "logistica"),
    i("full", "Full", "Produtos e candidatos", "full"),
    i("flex", "Flex e envios", "Desempenho do Flex", "logistica")] },
  { id: "reputacao", nome: "Reputação", itens: [
    i("perfil", "Perfil e medalha", "Termômetro e loja oficial", "reputacao"),
    i("tiers", "Requisitos por tier", "Líder, Gold e Platinum", "reputacao"),
    i("qualidade", "Qualidade dos anúncios", "Níveis e o que melhorar", "qualidade"),
    i("reclamacoes", "Reclamações e atrasos", "Indicadores do período", "reputacao")] },
] as const;

export type Vista = (typeof VISTAS)[number]["id"];
