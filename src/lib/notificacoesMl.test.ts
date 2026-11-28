import { describe, expect, it } from "vitest";
import { alertaMlAtivo, DURACAO_ALERTA_ML_MS, notificacoesMlVisiveis } from "./notificacoesMl";

describe("alertas internos do Mercado Livre", () => {
  const agora = Date.parse("2026-11-28T03:00:00Z");
  it("dura 24 horas e deixa de alertar exatamente no limite", () => {
    expect(DURACAO_ALERTA_ML_MS).toBe(86_400_000);
    expect(alertaMlAtivo(new Date(agora - 86_400_000 + 1).toISOString(), null, agora)).toBe(true);
    expect(alertaMlAtivo(new Date(agora - 86_400_000).toISOString(), null, agora)).toBe(false);
  });
  it("expirar preserva o registro e não marca como lido", () => {
    const registro = { criado_em: "2026-11-26T03:00:00Z", lida_em: null };
    const historico = [registro];
    expect(notificacoesMlVisiveis(historico, false, agora)).toEqual([]);
    expect(notificacoesMlVisiveis(historico, true, agora)).toEqual([{ criado_em: "2026-11-26T03:00:00Z", lida_em: null }]);
  });
  it("um aviso lido não volta a alertar durante as 24 horas", () => {
    expect(alertaMlAtivo("2026-11-28T02:00:00Z", "2026-11-28T02:01:00Z", agora)).toBe(false);
  });
});