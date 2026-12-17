import { describe, expect, it } from "vitest";
import { agregarPorLoja, alavancas, type LinhaDiaria } from "./calculo";
import { lerResumoDiario } from "./resumoDiario";

describe("resumo diário compacto", () => {
  const base: LinhaDiaria = { seller_id: "loja", data: "2026-11-01", tgmv_lc: 100, tsi: 2, visits: 10, tgmv_lc_full: 40, tgmv_lc_flex: 10, tgmv_lc_pads: 20, cdp_tgmv_lc: 30, tgmv_lc_clips: 5, visits_match: 4, visits_cheaper: 3, visits_expensive: 3 };
  const rows = [base, { ...base, data: "2026-11-02", tgmv_lc: 200, tsi: 4, tgmv_lc_full: null }];
  const aggregate = { linhas: 2, gmv: 300, itens: 6, visitas: 20, full: 40, flex: 20, ads: 40, promo: 60, clips: 10, visMatch: 8, visCheaper: 6, visExpensive: 6, mGmv: 2, mFull: 1, mFlex: 2, mAds: 2, mPromo: 2, mClips: 2, mComp: 2 };
  it("preserva os mesmos totais e cobertura do cálculo por linhas", () => {
    const actual = lerResumoDiario(aggregate);
    expect(actual).toEqual(agregarPorLoja(rows, { ini: "2026-11-01", fim: "2026-11-02", dias: 2 }).get("loja"));
    expect(actual.gmv).toBe(300);
    expect(actual.itens).toBe(6);
  });
  it("mantém desconhecido o Full com cobertura incompleta", () => {
    expect(alavancas(lerResumoDiario(aggregate)).full).toBeNull();
    expect(alavancas(lerResumoDiario(aggregate)).ads).toBeCloseTo(40 / 300);
  });
  it("recusa resumo parcial em vez de inventar zeros", () => {
    const { mComp: _ignored, ...partial } = aggregate;
    expect(() => lerResumoDiario(partial)).toThrow();
    expect(() => lerResumoDiario({ ...aggregate, gmv: null })).toThrow();
    expect(() => lerResumoDiario({ ...aggregate, mFull: 3 })).toThrow();
  });
});