import { faturamentoMensal, projetadoMensal } from "./data";

const L = 1380, A = 390, BASE = 356, MAX = 150, ALT = 320;
const y = (v: number) => BASE - (v / MAX) * ALT;
// Faixa da linha de variação: 0% fica 62px acima da base; 1 p.p. = 3,2px
const yVar = (p: number) => BASE - 62 - p * 3.2;
const pct = (p: number) => `${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(1).replace(".", ",")}%`;

export default function GraficoProjetado() {
  const passo = L / faturamentoMensal.length;
  const pontos = faturamentoMensal.map(([mes, real], i) => {
    const proj = projetadoMensal[i];
    return { mes, real, proj, x: passo * i + passo / 2, p: (real / proj - 1) * 100 };
  });

  // Curva suave (Catmull-Rom) passando pela variação de cada mês
  const xy = pontos.map((d) => [d.x, yVar(d.p)]);
  const curva = xy.slice(1).reduce((c, p2, i) => {
    const p0 = xy[i - 1] ?? xy[i], p1 = xy[i], p3 = xy[i + 2] ?? p2;
    return `${c} C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
  }, `M ${xy[0][0]} ${xy[0][1]}`);

  return (
    <div className="pg-card">
      <h2>Realizado x projetado</h2>
      <span className="pg-cap">R$ mil · 2027</span>
      <div className="pg-leg">
        <span><i className="real" />Realizado</span>
        <span><i className="proj" />Projetado</span>
        <span><i className="var" />Variação vs projetado</span>
      </div>
      <svg className="pg-svg" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Faturamento mensal realizado e projetado">
        {pontos.map((d) => (
          <g key={d.mes}>
            <rect x={d.x - 45} y={y(d.real)} width="44" height={BASE - y(d.real)} rx="6" fill="#367CDD" />
            <rect x={d.x + 1} y={y(d.proj)} width="44" height={BASE - y(d.proj)} rx="6" fill="#000080" />
            <text x={d.x} y={A - 8} textAnchor="middle" className="mes">{d.mes}</text>
          </g>
        ))}
        {pontos.map((d) => {
          // O rótulo do realizado fica acima das duas barras vizinhas
          const topo = Math.min(y(d.real), y(d.proj));
          return (
            <g key={d.mes}>
              <text x={d.x - 23} y={topo - 8} textAnchor="middle" className="vr">{Math.round(d.real)}</text>
              <text x={d.x + 23} y={y(d.proj) - 8} textAnchor="middle" className="vp">{d.proj}</text>
            </g>
          );
        })}
        <path d={curva} fill="none" stroke="#fff" strokeWidth="5" />
        <path d={curva} fill="none" stroke="#0E1420" strokeWidth="2" strokeDasharray="7 5" />
        {pontos.map((d) => (
          <g key={d.mes}>
            <circle cx={d.x} cy={yVar(d.p)} r="4.5" fill="#0E1420" stroke="#fff" strokeWidth="2" />
            <rect x={d.x - 37} y={yVar(d.p) + 10} width="74" height="28" rx="7" fill="#EBF0F7" fillOpacity="0.94" />
            <text x={d.x} y={yVar(d.p) + 29} textAnchor="middle" className="pilula">{pct(d.p)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
