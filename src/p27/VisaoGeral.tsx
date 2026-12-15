import type { ReactNode } from "react";
import type { EligibilityItem } from "@/hooks/useEligibility";
import type { ListingQuality } from "@/hooks/useListingsQuality";
import type { LojaDiagnostico } from "@/hooks/useCarteiraConsolidado";
import Placar from "./Placar";
import GraficoProjetado from "./GraficoProjetado";
import Causa from "./Causa";
import Acoes from "./Acoes";
import Detalhe from "./Detalhe";

type Props = {
  sellerId?: string;
  kpis: any[];
  ate?: string;
  estoque?: EligibilityItem[];
  qualidade?: ListingQuality[];
  lojas?: LojaDiagnostico[];
  onLoja: (sellerId: string) => void;
  abrir: (secao: string) => void;
  completo: ReactNode;
};

const Camada = ({ n, nome, pergunta, children }: { n: number; nome: string; pergunta: string; children: ReactNode }) => (
  <section className="p27-camada" aria-label={nome}>
    <div className="p27-camada-titulo"><b>{n}</b><span>{nome}</span><em>{pergunta}</em></div>
    {children}
  </section>
);

/** Visão geral em 4 camadas: Placar, Causa, Ação e Detalhe. */
export default function VisaoGeral({ sellerId, kpis, ate, estoque, qualidade, lojas, onLoja, abrir, completo }: Props) {
  return (
    <div className="p27-visao">
      <Camada n={1} nome="Placar" pergunta="Como estou?">
        <Placar kpis={kpis} ate={ate} />
      </Camada>
      <Camada n={2} nome="Causa" pergunta="Por que mudou?">
        <GraficoProjetado sellerId={sellerId} kpis={kpis} ate={ate} />
        <Causa kpis={kpis} ate={ate} />
      </Camada>
      <Camada n={3} nome="Ação" pergunta="O que faço agora?">
        <Acoes key={sellerId ?? "carteira"} sellerId={sellerId} estoque={estoque} qualidade={qualidade} lojas={lojas} onLoja={onLoja} />
      </Camada>
      <Camada n={4} nome="Detalhe" pergunta="Onde exatamente?">
        <Detalhe vista="vendas" key={sellerId ?? "carteira"} sellerId={sellerId} kpis={kpis} ate={ate} estoque={estoque} abrir={abrir} completo={completo} />
      </Camada>
    </div>
  );
}
