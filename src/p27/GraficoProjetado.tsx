import { useMetasLoja } from "@/hooks/useMetasLoja";
import { delta, num } from "@/lib/format";
import { nomeMes, porMes, variacao } from "./dados";

type Props = { sellerId?: string; kpis: any[]; ate?: string };

const L = 1380, A = 390, BASE = 356, ALT = 300;

/** Realizado (KPIs mensais) x projetado (tabela metas_loja). Sem meta, não desenha projetado. */
export default function GraficoProjetado({ sellerId, kpis, ate }: Props) {
  const { data: metas = [] } = useMetasLoja(sellerId);
  const meses = porMes(kpis).filter((m) => !ate || m.mes <= ate.slice(0, 7)).slice(-12);
  if (!meses.length) return null;

  const meta = new Map(metas.map((m) => [m.mes.slice(0, 7), m.metaFaturamento]));
  const passo = L / 12;
  const sobra = (L - passo * meses.length) / 2;
  const pontos = meses.map((m, i) => {
    const proj = sellerId ? meta.get(m.mes) ?? null : null;
    return { mes: m.mes, real: m.faturamento, proj, v: variacao(m.faturamento, proj), x: sobra + passo * i + passo / 2 };
  });

  const max = Math.max(...pontos.map((d) => Math.max(d.real, d.proj ?? 0)), 1);
  const y = (v: number) => BASE - (v / max) * ALT;
  const maiorVar = Math.max(...pontos.map((d) => Math.abs(d.v ?? 0)), 1);
  const yVar = (p: number) => BASE - 90 - (p / maiorVar) * 50;
  const temMeta = pontos.some((d) => d.proj != null);

  // Curva suave (Catmull-Rom) só entre meses seguidos que têm meta
  const trechos: number[][][] = [[]];
  pontos.forEach((d) => (d.v == null ? trechos.push([]) : trechos[trechos.length - 1].push([d.x, yVar(d.v)])));
  const curva = (xy: number[][]) =>
    xy.slice(1).reduce((c, p2, i) => {
      const p0 = xy[i - 1] ?? xy[i], p1 = xy[i], p3 = xy[i + 2] ?? p2;
      return `${c} C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
    }, `M ${xy[0][0]} ${xy[0][1]}`);
  const mil = (v: number) => num(v / 1000);

  return (
    <div className="p27-cartao">
      <div className="p27-cabeca">
        <div>
          <h2>Realizado x projetado</h2>
          <span className="p27-rotulo">R$ mil · {nomeMes(meses[0].mes)} a {nomeMes(meses[meses.length - 1].mes)}</span>
        </div>
        <div className="p27-legenda">
          <span><i className="real" />Realizado</span>
          {temMeta && <span><i className="proj" />Projetado</span>}
          {temMeta && <span><i className="var" />Variação vs projetado</span>}
        </div>
      </div>
      {!temMeta && (
        <p className="p27-aviso">
          {sellerId ? "Sem meta cadastrada para estes meses. Cadastre em Planejamento › Metas." : "Selecione uma loja para comparar com a meta."}
        </p>
      )}
      <svg className="p27-svg" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Faturamento mensal realizado e projetado">
        {pontos.map((d) => (
          <g key={d.mes}>
            <rect x={d.proj == null ? d.x - 22 : d.x - 45} y={y(d.real)} width="44" height={BASE - y(d.real)} rx="6" fill="#367CDD" />
            {d.proj != null && <rect x={d.x + 1} y={y(d.proj)} width="44" height={BASE - y(d.proj)} rx="6" fill="#000080" />}
            <text x={d.proj == null ? d.x : d.x - 23} y={Math.min(y(d.real), y(d.proj ?? 0)) - 8} textAnchor="middle" className="vr">{mil(d.real)}</text>
            {d.proj != null && <text x={d.x + 23} y={y(d.proj) - 8} textAnchor="middle" className="vp">{mil(d.proj)}</text>}
            <text x={d.x} y={A - 8} textAnchor="middle" className="mes">{nomeMes(d.mes)}</text>
          </g>
        ))}
        {trechos.filter((t) => t.length > 1).map((t, i) => (
          <g key={i} fill="none">
            <path d={curva(t)} stroke="#fff" strokeWidth="5" />
            <path d={curva(t)} stroke="#0E1420" strokeWidth="2" strokeDasharray="7 5" />
          </g>
        ))}
        {pontos.map((d) => d.v != null && (
          <g key={d.mes}>
            <circle cx={d.x} cy={yVar(d.v)} r="4.5" fill="#0E1420" stroke="#fff" strokeWidth="2" />
            <rect x={d.x - 37} y={yVar(d.v) + 10} width="74" height="28" rx="7" fill="#EBF0F7" fillOpacity="0.94" />
            <text x={d.x} y={yVar(d.v) + 29} textAnchor="middle" className="pilula">{delta(d.v)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
