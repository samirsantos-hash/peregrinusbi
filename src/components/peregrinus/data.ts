export const abas = ["VISÃO GERAL", "VENDAS", "ADS", "ESTOQUE", "REPUTAÇÃO"];

export const kpis = [
  { label: "Faturamento", valor: "R$ 1,28 mi", delta: "▲ 18,4% vs 2026", alta: true },
  { label: "Pedidos", valor: "4.120", delta: "▲ 12,1% vs 2026", alta: true },
  { label: "Ticket médio", valor: "R$ 311,77", delta: "▲ 5,6% vs 2026", alta: true },
  { label: "Conversão", valor: "4,2%", delta: "▼ 0,3 p.p. vs 2026", alta: false },
];

export const ads = {
  acos: "8,0%",
  linhas: [
    ["Investimento", "R$ 51.380"],
    ["Receita via Ads", "R$ 642.250"],
    ["ROAS", "12,5x"],
  ],
};

export const lojas = [
  { nickname: "LOJAEXEMPLO.AUTOPECAS", custId: "100000001" },
  { nickname: "LOJAEXEMPLO.PNEUS", custId: "100000002" },
  { nickname: "LOJAEXEMPLO.ACESSORIOS", custId: "100000003" },
];

// R$ mil
export const faturamentoMensal = [
  ["Jan", 78], ["Fev", 82], ["Mar", 95], ["Abr", 90], ["Mai", 108], ["Jun", 102],
  ["Jul", 110], ["Ago", 118], ["Set", 112], ["Out", 121], ["Nov", 139], ["Dez", 129.5],
] as const;

// R$ mil (fictício)
export const projetadoMensal = [72, 85, 90, 96, 100, 104, 108, 112, 115, 118, 125, 135];

export const topAnuncios = [
  { produto: "Kit amortecedor dianteiro", receita: "R$ 184.300", unid: "591", conv: "5,1%", tom: "ok", status: "Saudável" },
  { produto: "Pastilha de freio cerâmica", receita: "R$ 142.900", unid: "1.020", conv: "4,8%", tom: "ok", status: "Saudável" },
  { produto: "Farol full LED", receita: "R$ 118.700", unid: "204", conv: "2,9%", tom: "wn", status: "Atenção" },
  { produto: "Jogo de tapetes premium", receita: "R$ 96.400", unid: "438", conv: "3,7%", tom: "ok", status: "Saudável" },
  { produto: "Bateria 60 Ah", receita: "R$ 71.200", unid: "142", conv: "1,8%", tom: "cr", status: "Estoque crítico" },
];
