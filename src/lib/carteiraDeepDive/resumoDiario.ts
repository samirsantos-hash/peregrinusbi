import { vazio, type Totais } from "./calculo";

/** Validates the server aggregate without manufacturing missing coverage. */
export function lerResumoDiario(value: unknown): Totais {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Resumo diário incompleto.");
  const source = value as Record<string, unknown>;
  const result = vazio();
  for (const key of Object.keys(result) as (keyof Totais)[]) {
    const raw = source[key];
    if (raw === null || raw === undefined || raw === "" || !["number", "string"].includes(typeof raw)) throw new Error("Resumo diário incompleto.");
    const number = Number(raw);
    if (!Number.isFinite(number)) throw new Error("Resumo diário inválido.");
    if ((key === "linhas" || key.startsWith("m")) && (!Number.isInteger(number) || number < 0)) throw new Error("Cobertura diária inválida.");
    result[key] = number;
  }
  if (Object.entries(result).some(([key, value]) => key.startsWith("m") && value > result.linhas)) throw new Error("Cobertura diária inválida.");
  return result;
}