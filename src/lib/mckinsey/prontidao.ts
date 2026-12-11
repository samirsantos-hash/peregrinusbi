import { COBERTURA_ALTA, MIN_COBERTURA, PESOS_PRONTIDAO } from './pesos';

export type ComponenteProntidao = keyof typeof PESOS_PRONTIDAO;
export type NotasProntidao = Partial<Record<ComponenteProntidao, number | null>>;
export interface AlvoProntidao {
  scoreQualidade: number | null;
  bpcDentroFaixa: number | null;
  reputacao: 'verde' | 'amarelo' | 'vermelho' | null;
  riscoRuptura: 'sem' | 'risco' | 'rompido' | null;
  fullAtivo: boolean | null;
}

export interface ResultadoProntidao {
  valor: number | null;
  cobertura: number;
  confianca: 'alta' | 'media' | 'baixa';
  ausentes: ComponenteProntidao[];
  gargalo: ComponenteProntidao | null;
}

export interface ProntidaoAvaliada extends ResultadoProntidao {
  /** Bloqueios absolutos: prevalecem sobre a média sem falsificar a nota medida. */
  vetos: ('estoque_rompido' | 'reputacao_vermelha')[];
}

export function avaliarProntidao(alvo: AlvoProntidao): ProntidaoAvaliada {
  const vetos: ProntidaoAvaliada['vetos'] = [];
  if (alvo.riscoRuptura === 'rompido') vetos.push('estoque_rompido');
  if (alvo.reputacao === 'vermelho') vetos.push('reputacao_vermelha');
  return { ...calcularProntidao(notasDe(alvo)), vetos };
}

export function notasDe(alvo: AlvoProntidao): NotasProntidao {
  const reputacao = { verde: 100, amarelo: 60, vermelho: 20 } as const;
  const estoque = { sem: 100, risco: 40, rompido: 0 } as const;
  return {
    qualidade: alvo.scoreQualidade,
    preco: alvo.bpcDentroFaixa,
    reputacao: alvo.reputacao === null ? null : reputacao[alvo.reputacao],
    estoque: alvo.riscoRuptura === null ? null : estoque[alvo.riscoRuptura],
    logistica: alvo.fullAtivo === null ? null : alvo.fullAtivo ? 100 : 40,
  };
}

/** Redistribui só os pesos medidos, sem reinterpretar ausências como nota zero. */
export function calcularProntidao(notas: NotasProntidao): ResultadoProntidao {
  let pesoPresente = 0;
  let soma = 0;
  let gargalo: ComponenteProntidao | null = null;
  let menorNota = Infinity;
  const ausentes: ComponenteProntidao[] = [];
  const componentes = Object.keys(PESOS_PRONTIDAO) as ComponenteProntidao[];
  const pesoTotal = componentes.reduce((s, c) => s + PESOS_PRONTIDAO[c], 0);
  for (const componente of componentes) {
    const nota = notas[componente];
    if (typeof nota !== 'number' || !Number.isFinite(nota) || nota < 0 || nota > 100) {
      ausentes.push(componente);
      continue;
    }
    const peso = PESOS_PRONTIDAO[componente];
    pesoPresente += peso;
    soma += nota * peso;
    if (nota < menorNota) {
      menorNota = nota;
      gargalo = componente;
    }
  }
  const cobertura = pesoPresente / pesoTotal * 100;
  if (cobertura < MIN_COBERTURA) {
    return { valor: null, cobertura, confianca: 'baixa', ausentes, gargalo: null };
  }
  return {
    valor: soma / pesoPresente,
    cobertura,
    confianca: cobertura >= COBERTURA_ALTA ? 'alta' : 'media',
    ausentes,
    gargalo,
  };
}

const ROTULOS: Record<ComponenteProntidao, string> = {
  qualidade: 'qualidade do anúncio', preco: 'competitividade de preço',
  reputacao: 'reputação da loja', estoque: 'estoque', logistica: 'logística',
};

export function textoBloqueio(gargalo: ComponenteProntidao | null): string | null {
  return gargalo === null ? null : ROTULOS[gargalo];
}