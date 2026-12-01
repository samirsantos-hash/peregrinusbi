import type { NivelCliente } from "@/lib/permissoes";

export type DadosCriacao = { email: string; role: string; lojas: number; nivel: NivelCliente | ""; senha?: string };

/** Itens obrigatórios que faltam para criar um acesso; lista vazia = pode criar. */
export function pendenciasCriacao(d: DadosCriacao): string[] {
  const faltas: string[] = [];
  if (!d.email.trim()) faltas.push("Informe o e-mail");
  if (d.role !== "admin" && d.lojas === 0) faltas.push("Selecione ao menos uma loja");
  if (d.role !== "admin" && !d.nivel) faltas.push("Selecione o nível (Tiro, Medius ou Peritus)");
  if (d.senha && d.senha.trim() && d.senha.trim().length < 8) faltas.push("A senha precisa ter no mínimo 8 caracteres");
  return faltas;
}
