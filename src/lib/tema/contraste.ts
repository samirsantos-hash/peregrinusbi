/**
 * Leitura dos tokens de cor do CSS e cálculo de contraste WCAG.
 *
 * Por que existe: os valores dos tokens passam no contraste e a tela não.
 * Dois motivos, os dois invisíveis olhando o CSS:
 *
 * 1. A opacidade das barras é aplicada depois do token. Uma barra de 6,5:1
 *    renderizada a 58% de opacidade chega ao olho com 2,8:1.
 * 2. Os tokens se resolvem por cadeias de var() entre blocos de especificidade
 *    diferente, e dois nomes distintos acabam no mesmo valor sem que ninguém
 *    perceba.
 *
 * Este módulo resolve a cadeia como o navegador resolveria e devolve o número
 * que o usuário enxerga.
 */

export type HSL = { h: number; s: number; l: number };
export type RGB = { r: number; g: number; b: number };

/** Blocos reconhecidos, com a especificidade que o navegador aplica. */
const ESPECIFICIDADE: ReadonlyArray<{ seletor: RegExp; tema: Tema[]; peso: number }> = [
  { seletor: /^:root$/, tema: ["claro", "escuro"], peso: 10 },
  { seletor: /^\.light$/, tema: ["claro"], peso: 10 },
  { seletor: /^\.dark$/, tema: ["escuro"], peso: 10 },
  { seletor: /^html\.light$/, tema: ["claro"], peso: 11 },
  { seletor: /^html\.dark$/, tema: ["escuro"], peso: 11 },
  { seletor: /^html\.dark,\s*html\.light$/, tema: ["claro", "escuro"], peso: 11 },
  { seletor: /^html\.light\s+body\.painel-ativo$/, tema: ["claro"], peso: 22 },
];

export type Tema = "claro" | "escuro";

type Declaracao = { nome: string; valor: string; peso: number; ordem: number };

/**
 * Extrai as declarações de custom property de cada bloco relevante.
 * Não é um parser de CSS completo: cobre os blocos que o design system usa.
 */
export function lerTokens(css: string, tema: Tema): Map<string, string> {
  const decls: Declaracao[] = [];
  let ordem = 0;

  // captura "seletor {  ...  }" em um nível de profundidade
  const blocos = css.matchAll(/([^{}]+)\{([^{}]*)\}/g);
  for (const bloco of blocos) {
    const seletor = bloco[1].replace(/\/\*[\s\S]*?\*\//g, "").trim();
    const regra = ESPECIFICIDADE.find((e) => e.seletor.test(seletor));
    if (!regra || !regra.tema.includes(tema)) continue;

    for (const d of bloco[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      decls.push({ nome: d[1], valor: d[2].trim(), peso: regra.peso, ordem: ordem++ });
    }
  }

  // especificidade decide; em empate, quem vem depois no arquivo vence
  decls.sort((a, b) => a.peso - b.peso || a.ordem - b.ordem);
  const mapa = new Map<string, string>();
  for (const d of decls) mapa.set(d.nome, d.valor);
  return mapa;
}

/** Segue a cadeia de var() até chegar a um valor literal. */
export function resolver(mapa: Map<string, string>, nome: string, profundidade = 0): string | null {
  if (profundidade > 20) return null; // referência circular
  const bruto = mapa.get(nome);
  if (bruto === undefined) return null;

  const ref = bruto.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)$/);
  if (ref) {
    const alvo = resolver(mapa, ref[1], profundidade + 1);
    return alvo ?? (ref[2]?.trim() || null);
  }
  return bruto;
}

/** "156 79% 37%" (formato shadcn, sem a função hsl) ou "#14A86C". */
export function paraRgb(valor: string): RGB | null {
  const hex = valor.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = Number.parseInt(hex[1], 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
  }

  const hsl = valor.trim().match(/^(-?[\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  if (!hsl) return null;
  return hslParaRgb({
    h: Number.parseFloat(hsl[1]),
    s: Number.parseFloat(hsl[2]),
    l: Number.parseFloat(hsl[3]),
  });
}

export function hslParaRgb({ h, s, l }: HSL): RGB {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = ln - c / 2;
  const faixas: Array<[number, number, number]> = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  // matiz pode vir fora de 0–360 ou como NaN; normaliza antes de indexar
  const i = Number.isFinite(hp) ? ((Math.floor(hp) % 6) + 6) % 6 : 0;
  const [r, g, b] = faixas[i];
  return { r: r + m, g: g + m, b: b + m };
}

function linearizar(canal: number): number {
  return canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
}

export function luminancia({ r, g, b }: RGB): number {
  return 0.2126 * linearizar(r) + 0.7152 * linearizar(g) + 0.0722 * linearizar(b);
}

export function contraste(a: RGB, b: RGB): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Cor efetiva de um elemento desenhado com opacidade sobre um fundo.
 * É esta — não a cor cheia — que o usuário enxerga.
 */
export function comOpacidade(frente: RGB, fundo: RGB, alfa: number): RGB {
  return {
    r: alfa * frente.r + (1 - alfa) * fundo.r,
    g: alfa * frente.g + (1 - alfa) * fundo.g,
    b: alfa * frente.b + (1 - alfa) * fundo.b,
  };
}

/** Mínimos da WCAG 2.1. */
export const MINIMO = { texto: 4.5, grafico: 3.0 } as const;
