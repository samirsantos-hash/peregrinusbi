import { useId } from "react";

export type Etapa = { rotulo: string; valor: string; taxa: string };

const CORES = [["#00003f", "#1b1bb0", "#000066"], ["#0a3577", "#2f7ae0", "#0d4796"], ["#1f55a0", "#62a6f5", "#2a69bd"]];
const SEG = 106;
const VAO = 12;

/** Funil em 3D. As larguras são visuais, sem escala proporcional aos valores. */
export default function Funil3D({ etapas, titulo }: { etapas: Etapa[]; titulo: string }) {
  const id = useId().replace(/:/g, "");
  const altura = etapas.length * (SEG + VAO) - VAO;
  const meia = (y: number) => 70 + 98 * Math.max(0, 1 - y / altura) ** 1.6;
  return (
    <svg className="p27-funil" viewBox={`0 0 340 ${altura + 46}`} role="img" aria-label={`${titulo}: ${etapas.map((e) => `${e.rotulo} ${e.valor} (${e.taxa})`).join(", ")}`}>
      <ellipse cx="170" cy={altura + 34} rx="86" ry="8" className="p27-funil-sombra" />
      {etapas.map((e, n) => {
        const cores = CORES[n % CORES.length];
        const y0 = 22 + n * (SEG + VAO);
        const y1 = y0 + SEG;
        const w0 = meia(y0 - 22);
        const w1 = meia(y1 - 22);
        const r0 = w0 * 0.13;
        const r1 = w1 * 0.13;
        const ys = Array.from({ length: 17 }, (_, k) => y0 + (k * SEG) / 16);
        const esquerda = ys.slice(1).map((y) => `L${170 - meia(y - 22)} ${y}`).join(" ");
        const direita = [...ys].reverse().slice(1).map((y) => `L${170 + meia(y - 22)} ${y}`).join(" ");
        const brilho = ys.map((y, k) => `${k ? "L" : "M"}${170 - meia(y - 22) * 0.78} ${y + r0 * 0.62}`).join(" ");
        const meio = y0 + r0 + (SEG - r0) / 2 + 4;
        return (
          <g key={e.rotulo}>
            <defs>
              <linearGradient id={`${id}g${n}`}>
                <stop offset="0" stopColor={cores[0]} /><stop offset=".34" stopColor={cores[1]} />
                <stop offset=".62" stopColor={cores[1]} /><stop offset="1" stopColor={cores[2]} />
              </linearGradient>
              <linearGradient id={`${id}t${n}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={cores[0]} /><stop offset="1" stopColor={cores[1]} />
              </linearGradient>
            </defs>
            <path d={`M${170 - w0} ${y0} ${esquerda} A${w1} ${r1} 0 0 0 ${170 + w1} ${y1} ${direita} A${w0} ${r0} 0 0 1 ${170 - w0} ${y0}Z`} fill={`url(#${id}g${n})`} />
            <ellipse cx="170" cy={y0} rx={w0} ry={r0} fill={`url(#${id}t${n})`} stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" />
            <path d={brilho} className="p27-funil-brilho" />
            <g textAnchor="middle" fill="#fff">
              <text x="170" y={meio - 22} fontSize="10" letterSpacing="1.4" opacity=".85">{e.rotulo.toUpperCase()}</text>
              <text x="170" y={meio + 3} fontSize="25" fontWeight="700">{e.valor}</text>
              <rect x="108" y={meio + 11} width="124" height="20" rx="10" fill="#fff" fillOpacity=".18" />
              <text x="170" y={meio + 25} fontSize="11.5" fontWeight="700">{e.taxa}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
