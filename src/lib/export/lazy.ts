/**
 * Carregamento sob demanda das bibliotecas de exportação.
 *
 * Por que isto existe: xlsx, jspdf e jszip somam mais de 1 MB. Importadas
 * estaticamente em qualquer componente alcançável pela primeira tela, o bundler
 * as coloca no grafo inicial e o navegador precisa baixá-las antes de pintar
 * qualquer coisa — mesmo para quem nunca clica em exportar.
 *
 * A promessa é memorizada, então o segundo clique não repete o download e o
 * módulo não é reavaliado.
 *
 * Regra: nenhum arquivo em src/ pode voltar a importar essas bibliotecas
 * estaticamente. O teste em semImportEstatico.test.ts trava isso.
 * Tipos continuam vindo por `import type`, que é apagado na compilação.
 */

/**
 * jszip e jspdf-autotable são CommonJS com `export =`. O TypeScript tipa o
 * namespace como o próprio valor, mas em tempo de execução o bundler entrega
 * `{ default: valor }`. O tipo e o runtime discordam, e o sistema de tipos não
 * tem como expressar isso — daí o desembrulho explícito.
 */
function desembrulhar<T>(modulo: unknown): T {
  return ((modulo as { default?: T })?.default ?? modulo) as T;
}

let promessaXlsx: Promise<typeof import("xlsx")> | null = null;
let promessaJsPdf: Promise<typeof import("jspdf")> | null = null;
let promessaAutoTable: Promise<typeof import("jspdf-autotable")> | null = null;
let promessaJsZip: Promise<typeof import("jszip")> | null = null;

/** Namespace completo: use como `const XLSX = await carregarXlsx()`. */
export function carregarXlsx() {
  if (!promessaXlsx) promessaXlsx = import("xlsx");
  return promessaXlsx;
}

/** Namespace: use como `const { jsPDF } = await carregarJsPdf()`. */
export function carregarJsPdf() {
  if (!promessaJsPdf) promessaJsPdf = import("jspdf");
  return promessaJsPdf;
}

/** Função do autotable, pronta para chamar. */
export function carregarAutoTable() {
  if (!promessaAutoTable) {
    promessaAutoTable = import("jspdf-autotable").then((m) =>
      desembrulhar<typeof import("jspdf-autotable")>(m),
    );
  }
  return promessaAutoTable;
}

/** Construtor JSZip, pronto para `new`. */
export function carregarJsZip() {
  if (!promessaJsZip) {
    promessaJsZip = import("jszip").then((m) => desembrulhar<typeof import("jszip")>(m));
  }
  return promessaJsZip;
}
