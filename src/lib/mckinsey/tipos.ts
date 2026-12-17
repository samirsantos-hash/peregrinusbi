/** Receita realizada: contrato independente dos critérios ainda em aprovação. */
export interface ContextoReceitaMckinsey {
  sellerId: string;
  inicio: string;
  fim: string;
}

export interface ReceitaAnuncioRealizada {
  mlb: string;
  /** Mesmo campo da projeção de pedidos pagos; nunca estimativa. */
  faturamentoCents: number | null;
}

export interface BaseReceitaMckinsey extends ContextoReceitaMckinsey {
  coberturaCompleta: boolean;
  itens: ReceitaAnuncioRealizada[];
}

export interface ValorEnvolvidoMckinsey {
  /** null: não é possível confirmar o total de todos os anúncios envolvidos. */
  totalCentavos: number | null;
  subtotalConfirmadoCentavos: number;
  porAnuncio: { mlb: string; faturamentoCentavos: number | null }[];
  semBase: string[];
}