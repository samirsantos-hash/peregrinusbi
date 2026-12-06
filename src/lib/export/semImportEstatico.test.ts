import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Por que este teste existe:
 *
 * xlsx, jspdf e jszip somam mais de 1 MB. Um único import estático de valor em
 * qualquer arquivo alcançável pela primeira tela coloca o pacote inteiro no
 * grafo inicial, e o navegador baixa tudo antes de pintar a primeira tela —
 * inclusive para quem nunca clica em exportar.
 *
 * A correção é tudo ou nada: basta um import estático remanescente para o ganho
 * voltar a zero. Sem este teste, qualquer pessoa reintroduz um import meses
 * depois e ninguém percebe, porque a tela continua funcionando — só volta a
 * ficar lenta.
 *
 * Use os carregadores de src/lib/export/lazy.ts dentro do handler.
 * `import type` continua permitido: é apagado na compilação.
 *
 * papaparse fica fora da lista de propósito: é muito menor e está em caminho
 * de upload. Se for medido e compensar, acrescente aqui.
 */

const PACOTES_PESADOS = ["xlsx", "jspdf", "jspdf-autotable", "jszip", "file-saver"];

const RAIZ = join(process.cwd(), "src");

function arquivosFonte(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      arquivosFonte(caminho, acc);
    } else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) {
      // Arquivos de teste não entram no bundle de produção, e este aqui carrega
      // exemplos em string que o detector leria como violação.
      acc.push(caminho);
    }
  }
  return acc;
}

/** Devolve os pacotes importados estaticamente como valor neste conteúdo. */
function importsEstaticos(conteudo: string): string[] {
  const achados: string[] = [];
  const padrao = new RegExp(`from\\s*["'](${PACOTES_PESADOS.join("|")})["']`, "g");

  for (const m of conteudo.matchAll(padrao)) {
    const inicio = conteudo.lastIndexOf("import", m.index ?? 0);
    if (inicio === -1) continue;
    const declaracao = conteudo.slice(inicio, (m.index ?? 0) + m[0].length);
    // `import type { X } from "xlsx"` não gera código: é apagado na compilação.
    if (/^import\s+type[\s{]/.test(declaracao)) continue;
    achados.push(m[1]);
  }
  return achados;
}

describe("bibliotecas de exportação carregam sob demanda", () => {
  it("nenhum arquivo em src/ importa xlsx, jspdf ou jszip estaticamente", () => {
    const violacoes: string[] = [];

    for (const caminho of arquivosFonte(RAIZ)) {
      const pacotes = importsEstaticos(readFileSync(caminho, "utf8"));
      for (const pacote of pacotes) {
        violacoes.push(`${relative(process.cwd(), caminho)} importa "${pacote}"`);
      }
    }

    expect(
      violacoes,
      `Import estático de biblioteca pesada reintroduzido. Cada um devolve o ` +
        `pacote ao grafo inicial e zera o ganho de carregamento. Troque por ` +
        `carregarXlsx / carregarJsPdf / carregarJsZip de src/lib/export/lazy.ts, ` +
        `chamados dentro do handler:\n  ${violacoes.join("\n  ")}`,
    ).toEqual([]);
  });

  it("detecta um import estático novo, e ignora import type", () => {
    // Guarda do próprio teste: se esta asserção quebrar, o detector parou de
    // detectar e o teste acima vira decoração que passa sempre.
    expect(importsEstaticos(`import * as XLSX from "xlsx";`)).toEqual(["xlsx"]);
    expect(importsEstaticos(`import JSZip from 'jszip';`)).toEqual(["jszip"]);
    expect(importsEstaticos(`import type { WorkBook } from "xlsx";`)).toEqual([]);
    expect(importsEstaticos(`const X = await import("xlsx");`)).toEqual([]);
  });
});
