import { describe, expect, it } from "vitest";
import { recursoDoTopico } from "../../supabase/functions/_shared/mlGestao";

describe("recursoDoTopico", () => {
  it("aceita os formatos reais de cada aviso", () => {
    expect(recursoDoTopico("questions", "/questions/123")).toBe(true);
    expect(recursoDoTopico("items", "/items/MLB123")).toBe(true);
    expect(recursoDoTopico("price_suggestion", "/suggestions/items/MLB1/details")).toBe(true);
    expect(recursoDoTopico("public_offers", "/seller-promotions/offers/OFFER-MLB1-2")).toBe(true);
    expect(recursoDoTopico("public_candidates", "/seller-promotions/candidates/CANDIDATE-MLB1-2")).toBe(true);
  });
  it("recusa caminho escolhido por quem forja o aviso", () => {
    expect(recursoDoTopico("questions", "/users/123/orders")).toBe(false);
    expect(recursoDoTopico("items", "/items/MLB1?attributes=x")).toBe(false);
    expect(recursoDoTopico("orders_v2", "/orders/1")).toBe(false);
  });
});
