/** Critérios internos de execução; não representam pontuação oficial. */
export const PESOS_PRONTIDAO = {
  qualidade: 30,
  preco: 25,
  reputacao: 20,
  estoque: 15,
  logistica: 10,
} as const;

export const MIN_COBERTURA = 50;
export const COBERTURA_ALTA = 80;
/** Só o eixo Y usa estes cortes; o eixo X exige referência calibrada da carteira. */
export const CORTES_VALOR = { baixo: 33, alto: 66 } as const;
export const MAX_CONCENTRACAO_FAIXA = 0.7;