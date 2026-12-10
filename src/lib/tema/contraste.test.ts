import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MINIMO,
  type Tema,
  comOpacidade,
  contraste,
  lerTokens,
  paraRgb,
  resolver,
} from "./contraste";

/**
 * Por que este teste existe:
 *
 * Duas falhas passaram despercebidas por meses no design system, e nenhuma das
 * duas é visível lendo o CSS.
 *
 * A primeira: quatro níveis de status que renderizavam dois. --crit e --warn
 * apontavam, por cadeias diferentes de var(), para o mesmo valor. O mesmo com
 * --warn-soft e --attention. Alerta e crítico eram a mesma cor na tela.
 *
 * A segunda: --panel-chart-bar-opacity é aplicada depois do token. Uma barra
 * verde de 6,5:1 desenhada a 58% de opacidade chega ao olho com 2,8:1, abaixo
 * do mínimo. O token passa, a barra não.
 *
 * Um teste que só olhasse os valores declarados não pegaria nenhuma das duas.
 * Este resolve a cadeia como o navegador resolve e aplica a opacidade antes de
 * medir.
 */

const CSS = readFileSync(join(process.cwd(), "src/index.css"), "utf8");

const TEMAS: Tema[] = ["claro", "escuro"];

/** Resolve um token e devolve RGB, ou null se ele não existir neste CSS. */
function cor(tema: Tema, token: string) {
  const valor = resolver(lerTokens(CSS, tema), token);
  return valor === null ? null : paraRgb(valor);
}

function canvas(tema: Tema) {
  return cor(tema, "--panel-canvas") ?? cor(tema, "--background");
}

/** Tokens que precisam ser distintos entre si: são níveis de uma escala. */
const ESCALA_STATUS = ["--crit", "--warn", "--warn-soft", "--attention"];

/** Cor funcional e o mínimo que ela precisa atingir sobre o canvas do tema. */
const FUNCIONAIS: Array<{ token: string; minimo: number; papel: string }> = [
  { token: "--panel-text", minimo: MINIMO.texto, papel: "texto principal" },
  { token: "--panel-text-secondary", minimo: MINIMO.texto, papel: "texto secundário" },
  { token: "--panel-positive", minimo: MINIMO.grafico, papel: "indicador positivo" },
  { token: "--panel-negative", minimo: MINIMO.grafico, papel: "indicador negativo" },
  { token: "--panel-brand", minimo: MINIMO.grafico, papel: "marca em gráfico" },
  { token: "--panel-action", minimo: MINIMO.grafico, papel: "botão" },
];

/** Séries de gráfico: todas precisam ser visíveis como elemento gráfico. */
const SERIES = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"];

describe("tokens de cor do painel", () => {
  it.each(TEMAS)("%s · níveis de status não colidem entre si", (tema) => {
    const vistos = new Map<string, string[]>();

    for (const token of ESCALA_STATUS) {
      const valor = resolver(lerTokens(CSS, tema), token);
      if (valor === null) continue;
      const chave = valor.replace(/\s+/g, " ").trim();
      vistos.set(chave, [...(vistos.get(chave) ?? []), token]);
    }

    const colisoes = [...vistos.entries()]
      .filter(([, tokens]) => tokens.length > 1)
      .map(([valor, tokens]) => `${tokens.join(" e ")} valem ${valor}`);

    expect(
      colisoes,
      `São níveis diferentes de uma escala e precisam de cores diferentes. ` +
        `Com valores iguais, a tela mostra menos degraus do que o código promete:\n  ` +
        colisoes.join("\n  "),
    ).toEqual([]);
  });

  it.each(TEMAS)("%s · cores funcionais atingem o mínimo sobre o canvas", (tema) => {
    const fundo = canvas(tema);
    if (!fundo) return; // CSS sem esses tokens: nada a verificar

    const falhas: string[] = [];
    for (const { token, minimo, papel } of FUNCIONAIS) {
      const c = cor(tema, token);
      if (!c) continue;
      const razao = contraste(c, fundo);
      if (razao < minimo) {
        falhas.push(`${token} (${papel}): ${razao.toFixed(2)}:1, mínimo ${minimo}:1`);
      }
    }

    expect(falhas, `Contraste insuficiente no tema ${tema}:\n  ${falhas.join("\n  ")}`).toEqual([]);
  });

  it.each(TEMAS)("%s · barras continuam visíveis depois da opacidade", (tema) => {
    const fundo = canvas(tema);
    if (!fundo) return;

    const bruto = resolver(lerTokens(CSS, tema), "--panel-chart-bar-opacity");
    const alfa = bruto === null ? 1 : Number.parseFloat(bruto);
    if (!Number.isFinite(alfa) || alfa >= 1) return; // sem opacidade, nada a corrigir

    const falhas: string[] = [];
    for (const token of [...SERIES, "--panel-positive", "--panel-negative", "--panel-brand"]) {
      const c = cor(tema, token);
      if (!c) continue;
      const cheio = contraste(c, fundo);
      const efetivo = contraste(comOpacidade(c, fundo, alfa), fundo);
      if (efetivo < MINIMO.grafico) {
        falhas.push(
          `${token}: ${cheio.toFixed(2)}:1 cheio, mas ${efetivo.toFixed(2)}:1 a ${alfa} de opacidade`,
        );
      }
    }

    expect(
      falhas,
      `A opacidade é aplicada depois do token, então estes passam no valor e ` +
        `falham na tela. Use a variante gráfica da cor com opacidade 1 em vez de ` +
        `esmaecer a variante cheia:\n  ${falhas.join("\n  ")}`,
    ).toEqual([]);
  });

  it.each(TEMAS)("%s · séries de gráfico se distinguem entre si", (tema) => {
    const presentes = SERIES.map((t) => ({ t, c: cor(tema, t) })).filter(
      (x): x is { t: string; c: NonNullable<typeof x.c> } => x.c !== null,
    );
    if (presentes.length < 2) return;

    const iguais: string[] = [];
    for (let i = 0; i < presentes.length; i++) {
      for (let j = i + 1; j < presentes.length; j++) {
        // 1,15:1 entre duas séries significa que elas se confundem no gráfico
        if (contraste(presentes[i].c, presentes[j].c) < 1.15) {
          iguais.push(`${presentes[i].t} e ${presentes[j].t}`);
        }
      }
    }

    expect(
      iguais,
      `Séries próximas demais para separar num gráfico de linha:\n  ${iguais.join("\n  ")}`,
    ).toEqual([]);
  });
});

describe("o detector funciona", () => {
  // Guarda do próprio teste: sem isto, um erro no parser transforma os testes
  // acima em decoração que passa sempre.
  const FIXTURE = `
    :root {
      --panel-canvas: 0 0% 4%;
      --panel-chart-bar-opacity: .58;
      --vermelho: 7 86% 55%;
      --laranja: 7 86% 55%;
      --crit: var(--vermelho);
      --warn: var(--laranja);
      --panel-negative: 6 86% 45%;
    }
    html.light {
      --panel-canvas: 0 0% 100%;
      --panel-date: 54 100% 50%;
    }
  `;

  it("resolve a cadeia de var() até o valor literal", () => {
    const mapa = lerTokens(FIXTURE, "escuro");
    expect(resolver(mapa, "--crit")).toBe("7 86% 55%");
    expect(resolver(mapa, "--warn")).toBe("7 86% 55%");
    expect(resolver(mapa, "--inexistente")).toBeNull();
  });

  it("respeita a especificidade: html.light vence :root no tema claro", () => {
    expect(resolver(lerTokens(FIXTURE, "claro"), "--panel-canvas")).toBe("0 0% 100%");
    expect(resolver(lerTokens(FIXTURE, "escuro"), "--panel-canvas")).toBe("0 0% 4%");
  });

  it("enxerga a colisão que passou meses despercebida", () => {
    const mapa = lerTokens(FIXTURE, "escuro");
    expect(resolver(mapa, "--crit")).toBe(resolver(mapa, "--warn"));
  });

  it("mede a queda causada pela opacidade", () => {
    const fundo = paraRgb("0 0% 4%")!;
    const vermelho = paraRgb("6 86% 45%")!;
    const cheio = contraste(vermelho, fundo);
    const efetivo = contraste(comOpacidade(vermelho, fundo, 0.58), fundo);

    expect(cheio).toBeGreaterThan(3); // o token passa
    expect(efetivo).toBeLessThan(2); // e a barra na tela não
  });

  it("calcula contraste conforme a WCAG", () => {
    const branco = paraRgb("#FFFFFF")!;
    const preto = paraRgb("#000000")!;
    expect(contraste(branco, preto)).toBeCloseTo(21, 1);
    expect(contraste(branco, branco)).toBeCloseTo(1, 5);
    // #767676 é o cinza canônico de 4,54:1 sobre branco
    expect(contraste(paraRgb("#767676")!, branco)).toBeCloseTo(4.54, 1);
  });
});
