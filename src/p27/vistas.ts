/** Opções rápidas do topo: Visão geral + as quatro tabelas de detalhe. */
export const VISTAS = [
  { id: "vendas", nome: "Vendas", permissoes: ["resumo.visualizar"] },
  { id: "ads", nome: "Ads", permissoes: ["publicidade.visualizar"] },
  { id: "estoque", nome: "Estoque", permissoes: ["full.visualizar", "logistica.visualizar"] },
  { id: "reputacao", nome: "Reputação", permissoes: ["reputacao.visualizar"] },
] as const;

export type Vista = (typeof VISTAS)[number]["id"];
