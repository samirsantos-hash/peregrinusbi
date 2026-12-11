import { describe, it, expect } from "vitest";
import { pendenciasCriacao } from "./criacaoAcesso";

describe("pendenciasCriacao", () => {
  it("exige o nível para consultor", () => {
    expect(pendenciasCriacao({ email: "a@b.com", role: "user", lojas: 1, nivel: "" })).toContain("Selecione o nível (Tiro, Medius ou Peritus)");
  });
  it("libera quando tudo foi preenchido", () => {
    expect(pendenciasCriacao({ email: "a@b.com", role: "user", lojas: 1, nivel: "tiro" })).toEqual([]);
  });
  it("admin não precisa de nível nem loja", () => {
    expect(pendenciasCriacao({ email: "a@b.com", role: "admin", lojas: 0, nivel: "" })).toEqual([]);
  });
});
