import type { AnuncioPlano, AcaoAnuncio } from '@/lib/queries/planoAcaoAnuncio';
import type { Faixa } from './classificar';

export type Esforco = 'baixo' | 'medio' | 'alto';
export type LentePlano = 'Semana' | 'Trimestre';

/** Reutiliza as ações de montarPlanos, sem regenerar seus cálculos ou instruções. */
export interface AlvoComPlano {
  sellerId: string;
  plano: Pick<AnuncioPlano, 'item_id' | 'item_name' | 'mlbLink' | 'acoes'>;
  faixa: Faixa;
  bloqueios: string[];
  faturamentoCentavos: number | null;
  esforcoPorAcao: Partial<Record<string, Esforco>>;
}

export interface ItemLote {
  sellerId: string;
  mlb: string;
  rotulo: string;
  mlbLink: string;
  evidencia: string;
  faturamentoCentavos: number;
}

export interface LotePlano {
  chave: string;
  diretriz: Pick<AcaoAnuncio, 'id' | 'categoria' | 'titulo'>;
  faixa: Faixa;
  bloqueios: string[];
  esforco: Esforco;
  itens: ItemLote[];
  faturamentoCentavos: number;
  prioridade: number;
}

const ORDEM_ESFORCO: Record<Esforco, number> = { baixo: 0, medio: 1, alto: 2 };

export function ordenarLotes(lotes: LotePlano[], lente: LentePlano = 'Trimestre'): LotePlano[] {
  return lotes
    .filter(l => lente !== 'Semana' || l.esforco === 'baixo')
    .slice()
    .sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos ||
      ORDEM_ESFORCO[a.esforco] - ORDEM_ESFORCO[b.esforco] || a.chave.localeCompare(b.chave))
    .map((lote, indice) => ({ ...lote, prioridade: indice + 1 }));
}

export function agruparEmLotes(alvos: AlvoComPlano[]) {
  const mapa = new Map<string, LotePlano>();
  const receitasUnicas = new Map<string, number>();
  const semReceita: string[] = [];
  const semEsforco: { mlb: string; acaoId: string }[] = [];
  for (const alvo of alvos) {
    const { plano, faturamentoCentavos } = alvo;
    const mlb = `MLB${plano.item_id.replace(/^MLB-?/, '')}`;
    if (!/^MLB\d+$/.test(mlb) || typeof faturamentoCentavos !== 'number' ||
      !Number.isSafeInteger(faturamentoCentavos) || faturamentoCentavos < 0) {
      semReceita.push(mlb);
      continue;
    }
    const alvoChave = `${alvo.sellerId}|${mlb}`;
    let temLinha = false;
    for (const acao of plano.acoes) {
      const esforco = alvo.esforcoPorAcao[acao.id];
      if (!esforco) {
        semEsforco.push({ mlb, acaoId: acao.id });
        continue;
      }
      const bloqueios = [...new Set(alvo.bloqueios)].sort();
      const chave = JSON.stringify([acao.id, alvo.faixa, esforco, bloqueios]);
      const existente = mapa.get(chave);
      const item: ItemLote = {
        sellerId: alvo.sellerId, mlb, rotulo: plano.item_name || mlb, mlbLink: plano.mlbLink,
        evidencia: acao.instrucao, faturamentoCentavos,
      };
      if (existente) {
        const anterior = existente.itens.find(i => i.sellerId === alvo.sellerId && i.mlb === mlb);
        if (anterior && anterior.faturamentoCentavos !== faturamentoCentavos) {
          throw new Error('Faturamento divergente para o mesmo anúncio.');
        }
        if (!anterior) {
          existente.itens.push(item);
          existente.faturamentoCentavos += faturamentoCentavos;
        }
      } else {
        mapa.set(chave, { chave, diretriz: { id: acao.id, categoria: acao.categoria, titulo: acao.titulo },
          faixa: alvo.faixa, bloqueios, esforco, itens: [item], faturamentoCentavos, prioridade: 0 });
      }
      temLinha = true;
    }
    if (temLinha) {
      const anterior = receitasUnicas.get(alvoChave);
      if (anterior !== undefined && anterior !== faturamentoCentavos) {
        throw new Error('Faturamento divergente para o mesmo anúncio.');
      }
      receitasUnicas.set(alvoChave, faturamentoCentavos);
    }
  }
  const totalCentavos = [...receitasUnicas.values()].reduce((s, v) => s + v, 0);
  if (!Number.isSafeInteger(totalCentavos) || [...mapa.values()].some(l => !Number.isSafeInteger(l.faturamentoCentavos))) {
    throw new Error('Faturamento envolvido fora do limite de precisão.');
  }
  return {
    lotes: ordenarLotes([...mapa.values()]),
    // Não somar os totais dos lotes: o mesmo anúncio pode exigir várias ações.
    totalCentavos,
    alvosComPlano: receitasUnicas.size,
    semReceita: [...new Set(semReceita)],
    semEsforco,
  };
}