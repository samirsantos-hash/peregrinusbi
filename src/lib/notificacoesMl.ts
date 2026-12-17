export const DURACAO_ALERTA_ML_MS = 24 * 60 * 60 * 1000;

export function alertaMlAtivo(criadoEm: string, lidaEm: string | null, agora = Date.now()): boolean {
  const criacao = Date.parse(criadoEm);
  return lidaEm === null && Number.isFinite(criacao) && criacao > agora - DURACAO_ALERTA_ML_MS;
}

export function notificacoesMlVisiveis<T extends { criado_em: string; lida_em: string | null }>(
  registros: T[], historico: boolean, agora = Date.now(),
): T[] {
  return historico ? registros : registros.filter((row) => alertaMlAtivo(row.criado_em, row.lida_em, agora));
}