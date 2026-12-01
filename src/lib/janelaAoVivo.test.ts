import { it, expect } from "vitest";
import { janelaAoVivo } from "./filtroPainel";
const hoje = new Date("2026-12-01T12:00:00Z");
it("recorta histórico longo para 366 dias até ontem", () => {
  expect(janelaAoVivo("2024-01-01", "2026-12-01", hoje)).toEqual({ inicio: "2025-11-30", fim: "2026-11-30" });
});
it("mantém seleção válida", () => {
  expect(janelaAoVivo("2026-11-20", "2026-11-26", hoje)).toEqual({ inicio: "2026-11-20", fim: "2026-11-26" });
});
