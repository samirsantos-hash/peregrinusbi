import { percentil as quantil, percentilDoValor } from '@/lib/ratioStats';
import { CORTES_VALOR, MAX_CONCENTRACAO_FAIXA, MIN_COBERTURA } from './pesos';
import type { ProntidaoAvaliada } from './prontidao';
import { textoBloqueio } from './prontidao';
import { agruparEmLotes } from './lotes';
import type { AlvoComPlano } from './lotes';

export type Faixa = 'A' | 'B' | 'C';
export type Nivel = 'baixo' | 'medio' | 'alto';

export interface ReferenciaCarteira {
  carteiraId: string;
  inicio: string;
  fim: string;
  ultimaJanelaFechada: boolean;
  coberturaCompleta: boolean;
  alvos: { id: string; prontidao: ProntidaoAvaliada }[];
}

export interface CalibracaoX {
  carteiraId: string;
  inicio: string;
  fim: string;
  baixo: number;
  alto: number;
  alvosReferencia: number;
  alvosCalibrados: number;
}

/**
 * Executada apenas ao atualizar a referência fechada da carteira, não por filtro.
 * Quantis empíricos dos alvos com base suficiente e sem veto; alvos vetados
 * permanecem baixos independentemente dos cortes e contam na concentração.
 * Nunca aplica 33/66 como fallback para a média bruta de prontidão.
 */
export function calibrarCortesX(referencia: ReferenciaCarteira): CalibracaoX | null {
  if (!referencia.carteiraId || !referencia.ultimaJanelaFechada || !referencia.coberturaCompleta ||
    !dataValida(referencia.inicio) || !dataValida(referencia.fim) || referencia.inicio > referencia.fim) return null;
  const ids = new Set<string>();
  const valores: number[] = [];
  for (const alvo of referencia.alvos) {
    if (!alvo.id || ids.has(alvo.id)) return null;
    ids.add(alvo.id);
    const p = alvo.prontidao;
    if (p.valor !== null && Number.isFinite(p.valor) && p.valor >= 0 && p.valor <= 100 &&
      p.cobertura >= MIN_COBERTURA && p.vetos.length === 0) valores.push(p.valor);
  }
  // Reutiliza a mesma exigência mínima do percentil existente no painel.
  if (valores.length < 5) return null;
  const baixo = quantil(valores, 100 / 3);
  const alto = quantil(valores, 200 / 3);
  if (baixo === null || alto === null || baixo >= alto) return null;
  return {
    carteiraId: referencia.carteiraId, inicio: referencia.inicio, fim: referencia.fim,
    baixo, alto, alvosReferencia: ids.size, alvosCalibrados: valores.length,
  };
}

function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const instante = Date.parse(`${data}T00:00:00Z`);
  return Number.isFinite(instante) && new Date(instante).toISOString().slice(0, 10) === data;
}

/** Universo recebido é exclusivamente a seleção visível com receita confirmada. */
export function percentilValorVisivel(universoCentavos: number[], valorCentavos: number): number | null {
  if (!Number.isSafeInteger(valorCentavos) || valorCentavos < 0 ||
    !universoCentavos.includes(valorCentavos) ||
    universoCentavos.some(v => !Number.isSafeInteger(v) || v < 0)) return null;
  return percentilDoValor(valorCentavos, universoCentavos);
}

const FAIXAS: Record<Nivel, Record<Nivel, Faixa>> = {
  alto: { alto: 'A', medio: 'A', baixo: 'B' },
  medio: { alto: 'A', medio: 'B', baixo: 'C' },
  baixo: { alto: 'B', medio: 'C', baixo: 'C' },
};
const ROTULOS: Record<Nivel, Record<Nivel, string>> = {
  alto: { alto: 'Executar agora', medio: 'Executar agora', baixo: 'Destravar primeiro' },
  medio: { alto: 'Executar agora', medio: 'Fazer em lote', baixo: 'Corrigir antes' },
  baixo: { alto: 'Fazer em lote', medio: 'Monitorar', baixo: 'Monitorar' },
};

export function classificar(
  valorPercentil: number | null,
  prontidao: ProntidaoAvaliada,
  calibracao: CalibracaoX | null,
  carteiraId: string,
) {
  if (valorPercentil === null || !Number.isFinite(valorPercentil) || valorPercentil < 0 || valorPercentil > 100 ||
    prontidao.valor === null || !Number.isFinite(prontidao.valor) || prontidao.valor < 0 || prontidao.valor > 100 ||
    prontidao.cobertura < MIN_COBERTURA || !calibracao || calibracao.carteiraId !== carteiraId ||
    !Number.isFinite(calibracao.baixo) || !Number.isFinite(calibracao.alto) ||
    calibracao.baixo < 0 || calibracao.alto > 100 || calibracao.baixo >= calibracao.alto) return null;
  // O veto é aplicado antes de comparar a média com os cortes de X.
  const nivelX: Nivel = prontidao.vetos.length > 0 ? 'baixo' :
    prontidao.valor < calibracao.baixo ? 'baixo' : prontidao.valor < calibracao.alto ? 'medio' : 'alto';
  const nivelY: Nivel = valorPercentil < CORTES_VALOR.baixo ? 'baixo' :
    valorPercentil < CORTES_VALOR.alto ? 'medio' : 'alto';
  return { faixa: FAIXAS[nivelY][nivelX], rotuloCelula: ROTULOS[nivelY][nivelX], nivelX, nivelY, vetos: prontidao.vetos };
}

/** Alvos únicos, não quantidade de diretrizes disparadas por anúncio. */
export function verificarConcentracao(alvos: { id: string; faixa: Faixa }[]) {
  const unicos = new Map<string, Faixa>();
  for (const alvo of alvos) {
    if (unicos.has(alvo.id) && unicos.get(alvo.id) !== alvo.faixa) {
      throw new Error('Classificação divergente para o mesmo alvo.');
    }
    unicos.set(alvo.id, alvo.faixa);
  }
  const contagens: Record<Faixa, number> = { A: 0, B: 0, C: 0 };
  for (const faixa of unicos.values()) contagens[faixa]++;
  const faixasConcentradas = (['A', 'B', 'C'] as const).filter(f =>
    unicos.size > 0 && contagens[f] / unicos.size > MAX_CONCENTRACAO_FAIXA);
  const precisaRecalibrar = faixasConcentradas.length > 0;
  return {
    contagens, total: unicos.size, faixasConcentradas, precisaRecalibrar,
    renderizarMatriz: unicos.size > 0 && !precisaRecalibrar,
    aviso: precisaRecalibrar ? 'Os cortes precisam ser recalibrados: uma faixa concentra mais de 70% dos alvos.' : null,
  };
}

export interface AlvoParaMatriz extends Omit<AlvoComPlano, 'faixa'> {
  prontidao: ProntidaoAvaliada;
}

/** Composição pura: nenhum ponto entra se não produzir uma linha de plano. */
export function montarMatriz(
  alvos: AlvoParaMatriz[],
  calibracao: CalibracaoX | null,
  carteiraId: string,
  periodoParcial: boolean,
) {
  const semBase: { id: string; ausentes: string[] }[] = [];
  const semPlano: string[] = [];
  const vistos = new Set<string>();
  const candidatos: AlvoParaMatriz[] = [];
  for (const alvo of alvos) {
    const id = `${alvo.sellerId}|${alvo.plano.item_id.replace(/^MLB-?/, '')}`;
    if (vistos.has(id)) throw new Error('Alvo duplicado na seleção da matriz.');
    vistos.add(id);
    const acoes = alvo.plano.acoes.filter(acao => alvo.esforcoPorAcao[acao.id] !== undefined);
    if (acoes.length === 0) {
      if (alvo.plano.acoes.length === 0) semPlano.push(id);
      else semBase.push({ id, ausentes: ['esforço da diretriz'] });
      continue;
    }
    const ausentes: string[] = [];
    if (alvo.prontidao.valor === null || alvo.prontidao.cobertura < MIN_COBERTURA) ausentes.push('prontidão com cobertura suficiente');
    if (typeof alvo.faturamentoCentavos !== 'number' || !Number.isSafeInteger(alvo.faturamentoCentavos) || alvo.faturamentoCentavos < 0) ausentes.push('faturamento realizado confirmado');
    if (!calibracao || calibracao.carteiraId !== carteiraId) ausentes.push('referência fechada da carteira');
    if (ausentes.length > 0) {
      semBase.push({ id, ausentes });
      continue;
    }
    candidatos.push({ ...alvo, plano: { ...alvo.plano, acoes } });
  }
  const universo = candidatos.flatMap(a => a.faturamentoCentavos === null ? [] : [a.faturamentoCentavos]);
  const classificados = candidatos.flatMap(alvo => {
    const valorCentavos = alvo.faturamentoCentavos;
    if (valorCentavos === null) return [];
    const valor = percentilValorVisivel(universo, valorCentavos);
    const classificacao = classificar(valor, alvo.prontidao, calibracao, carteiraId);
    if (!classificacao || valor === null || !calibracao) {
      semBase.push({ id: `${alvo.sellerId}|${alvo.plano.item_id}`, ausentes: ['base suficiente para posicionamento'] });
      return [];
    }
    const vetos = classificacao.vetos.map(v => v === 'estoque_rompido' ? 'estoque rompido' : 'reputação vermelha');
    const gargalo = classificacao.faixa === 'B' ? textoBloqueio(alvo.prontidao.gargalo) : null;
    const bloqueios = [...new Set([...alvo.bloqueios, ...vetos, ...(gargalo && vetos.length === 0 ? [gargalo] : [])])];
    return [{
      ...alvo, ...classificacao, valor,
      bloqueios,
      // Posição de veto não é apresentada como nota medida.
      posicaoX: classificacao.vetos.length > 0 ? calibracao.baixo / 2 : alvo.prontidao.valor,
    }];
  });
  const planos = agruparEmLotes(classificados);
  const concentracao = verificarConcentracao(classificados.map(a => ({
    id: `${a.sellerId}|${a.plano.item_id}`, faixa: a.faixa,
  })));
  return { classificados, semBase, semPlano, ...planos, concentracao, periodoParcial };
}