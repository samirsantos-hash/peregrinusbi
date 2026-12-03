/** Pure UTC window validation; no silent clipping or fallback to recent days. */
export function periodoSelecionado(inicio?: string, fim?: string, agora = new Date()) {
  if (inicio === undefined && fim === undefined) return undefined;
  const ler = (s?: string) => {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Informe as duas datas no formato AAAA-MM-DD.');
    const t = Date.parse(`${s}T00:00:00.000Z`);
    if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error('Informe datas válidas.');
    return t;
  };
  const de = ler(inicio), ate = ler(fim);
  const hoje = Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate());
  const dias = (ate - de) / 864e5 + 1;
  if (dias < 1 || dias > 366 || ate >= hoje) throw new Error('Selecione de 1 a 366 dias completos, até ontem.');
  const anteriorFim = new Date(de - 864e5).toISOString().slice(0, 10);
  const anteriorInicio = new Date(de - dias * 864e5).toISOString().slice(0, 10);
  return { periodo: { inicio: String(inicio), fim: String(fim) }, anterior: { inicio: anteriorInicio, fim: anteriorFim }, dias };
}