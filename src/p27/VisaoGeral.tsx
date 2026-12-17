import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { VISTAS } from "./vistas";
import type { LojaDiagnostico } from "@/hooks/useCarteiraConsolidado";
import Placar from "./Placar";
import GraficoProjetado from "./GraficoProjetado";
import Causa from "./Causa";
import Acoes from "./Acoes";
import Secao, { type DadosSecao } from "./Secao";

type Props = DadosSecao & { lojas?: LojaDiagnostico[]; onLoja: (sellerId: string) => void };

const Camada = ({ id, n, nome, pergunta, children }: { id: string; n: number; nome: string; pergunta: string; children: ReactNode }) => (
  <section className="p27-camada" id={`p27-${id}`} aria-label={nome}>
    <div className="p27-camada-titulo"><b>{n}</b><span>{nome}</span><em>{pergunta}</em></div>
    {children}
  </section>
);

/** Visão geral (Placar, Causa, Ação) ou a subseção escolhida no menu rápido. */
export default function VisaoGeral({ lojas, onLoja, ...d }: Props) {
  const [params, setParams] = useSearchParams();
  const sec = params.get("sec") ?? undefined;
  const vista = VISTAS.find((v) => v.id === params.get("vista"))?.id ?? "geral";

  useEffect(() => {
    if (vista === "geral" && sec) document.getElementById(`p27-${sec}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [vista, sec]);

  if (vista !== "geral")
    return (
      <Secao {...d} vista={vista} sec={sec} irPara={(destino) => {
        const next = new URLSearchParams(params);
        next.set("sec", destino);
        setParams(next, { replace: true });
      }} />
    );

  return (
    <div className="p27-visao">
      <Camada id="placar" n={1} nome="Placar" pergunta="Como estou?">
        <Placar kpis={d.kpis} ate={d.ate} />
      </Camada>
      <Camada id="causa" n={2} nome="Causa" pergunta="Por que mudou?">
        <GraficoProjetado sellerId={d.sellerId} kpis={d.kpis} ate={d.ate} />
        <Causa kpis={d.kpis} ate={d.ate} />
      </Camada>
      <Camada id="acao" n={3} nome="Ação" pergunta="O que faço agora?">
        <Acoes key={d.sellerId ?? "carteira"} sellerId={d.sellerId} estoque={d.estoque} qualidade={d.qualidade} lojas={lojas} onLoja={onLoja} />
      </Camada>
    </div>
  );
}
