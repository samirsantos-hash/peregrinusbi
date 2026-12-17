import NumeroAnimado from "@/components/ds/NumeroAnimado";
import { useId, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { brl, num, pct } from "@/lib/format";
import TooltipInfo from "./TooltipInfo";
import { funilCincoEtapas } from "@/lib/funilCincoEtapas";
import FunilAnunciosAbc from "@/components/ml/FunilAnunciosAbc";

interface KpiFunil {
  date?: string;
  visits: number;
  tsi: number;
  gmv: number;
  tgmv?: number;
  bpc?: number | null;
}

/** Only measured stages; no cart or checkout estimates. */
export default function FunilVendas({
  kpis,
  periodo,
  indice = 4,
  ocultarTitulo = false,
  custId,
}: {
  custId?: string;
  kpis: KpiFunil[];
  periodo?: string;
  indice?: number;
  ocultarTitulo?: boolean;
}) {
  const reduzirMovimento = useReducedMotion();
  const materialId = useId().replace(/:/g, '');
  const d = useMemo(() => {
    const s = (f: (k: KpiFunil) => number) => kpis.reduce((a, k) => a + (Number(f(k)) || 0), 0);
    const visitas = s((k) => k.visits);
    const unidades = s((k) => k.tsi);
    const fat = s((k) => k.tgmv || k.gmv);
    const bpcs = kpis.map((k) => k.bpc).filter((v): v is number => v != null && Number.isFinite(v));
    const bpcMedio = bpcs.length ? bpcs.reduce((a, b) => a + b, 0) / bpcs.length : null;
    return { visitas, unidades, fat, bpcMedio, funil: funilCincoEtapas(visitas, unidades) };
  }, [kpis]);

  const titulo = `${indice} · Funil de conversão${periodo ? ` · ${periodo}` : ""}`;

  if (d.visitas <= 0) {
    return (
      <section aria-label="Funil de conversão" className="space-y-3">
        {!ocultarTitulo && <h2 className="ds-rotulo">{titulo}</h2>}
        <div className="ds-kpi rounded-xl p-5 text-sm text-muted-foreground">
          Sem visitas no período — carregue a base de visitas para ver a conversão.
        </div>
      </section>
    );
  }

  const { etapas, cvr, maiorAbandono } = d.funil;
  const ticket = d.unidades > 0 ? d.fat / d.unidades : 0;
  const receitaVisita = d.fat / d.visitas;

  return (
    <section aria-label="Funil de conversão" className="funil-suave space-y-4 py-3">
      {!ocultarTitulo && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="ds-rotulo">{titulo}</h2>
          <TooltipInfo text="Só etapas medidas: visitas e unidades vendidas. O Mercado Livre não informa carrinho nem checkout, então essas etapas não são mostradas." />
        </div>
      )}
      {ocultarTitulo && (
        <div className="mb-3 flex justify-end">
          <TooltipInfo text="Só etapas medidas: visitas e unidades vendidas. O Mercado Livre não informa carrinho nem checkout, então essas etapas não são mostradas." />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="funil-fluido-container lg:col-span-2" role="group" aria-label="Funil de etapas reais">
          <svg className="funil-fluido-svg" viewBox="0 0 800 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id={`${materialId}-corpo`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--funil-vidro-cor)" stopOpacity=".1" />
                <stop offset="20%" stopColor="var(--funil-vidro-cor)" stopOpacity=".4" />
                <stop offset="50%" stopColor="var(--funil-vidro-cor)" stopOpacity=".15" />
                <stop offset="80%" stopColor="var(--funil-vidro-cor)" stopOpacity=".5" />
                <stop offset="100%" stopColor="var(--funil-vidro-cor)" stopOpacity=".1" />
              </linearGradient>
              <radialGradient id={`${materialId}-topo`}>
                <stop offset="50%" stopColor="var(--funil-vidro-cor)" stopOpacity=".12" />
                <stop offset="100%" stopColor="var(--funil-vidro-cor)" stopOpacity=".45" />
              </radialGradient>
            </defs>
            <path className="funil-corpo" d="M50 60 C50 100 750 100 750 60 L600 340 C600 370 200 370 200 340 Z" fill={`url(#${materialId}-corpo)`} />
            <ellipse className="funil-topo" cx="400" cy="60" rx="350" ry="40" fill={`url(#${materialId}-topo)`} />
            <ellipse className="funil-reflexo" cx="400" cy="58" rx="348" ry="38" fill="none" strokeWidth="1" strokeDasharray="400 1000" strokeDashoffset="1200" />
            <ellipse className="funil-base" cx="400" cy="340" rx="200" ry="25" />
            <path className="funil-divisoria" d="M125 200 C125 230 675 230 675 200" fill="none" strokeDasharray="6 6" />
          </svg>
          {etapas.map((e, i) => {
            const daAnterior = i > 0 && etapas[i - 1].valor > 0 ? e.valor / etapas[i - 1].valor : 1;
            const eMaiorDrop =
              maiorAbandono != null &&
              i > 0 &&
              maiorAbandono.de === etapas[i - 1].nome &&
              maiorAbandono.para === e.nome;

            return (
              <motion.div
                key={e.id}
                initial={reduzirMovimento ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08, duration: 0.28 }}
                title={`${e.nome}: ${num(e.valor)}${e.fonte === "estimativa" ? " (estimativa)" : ""}`}
                className="funil-etapa"
              >
                <div className="relative flex max-w-full items-center gap-1.5">
                  <p className="text-xs font-medium tracking-normal text-foreground">{e.nome}</p>
                  {e.fonte === "estimativa" && (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-px text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      estimativa
                    </span>
                  )}
                </div>
                <p className="funil-etapa-valor tabular-nums text-foreground">
                  <NumeroAnimado valor={num(e.valor)} />
                </p>
                {e.nota && <p className="relative max-w-full text-xs text-muted-foreground">{e.nota}</p>}
                {i > 0 && (
                  <p className="relative max-w-full text-xs leading-tight tabular-nums text-muted-foreground">
                    {pct(daAnterior * 100, 2)} da etapa anterior
                    {eMaiorDrop ? " · maior abandono" : ""}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>

        <div className="space-y-3">
          <div className="noite-vidro rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Conversão final</p>
            <p className="text-2xl font-semibold tabular-nums tracking-normal text-foreground">
              <NumeroAnimado valor={cvr != null ? pct(cvr * 100, 2) : "—"} />
            </p>
            <p className="text-[11px] text-muted-foreground">
              unidades ÷ visitas
              {cvr != null ? ` · a cada 100 visitas, ${num(cvr * 100, 1)} unidades` : ""}
            </p>
          </div>

          {maiorAbandono && (
            <div className="rounded-2xl border border-border bg-muted/30 p-3.5 text-xs">
              <p className="font-medium text-foreground">
                {maiorAbandono.estimado ? "Maior queda estimada" : "Maior abandono"}
              </p>
              <p className="mt-0.5 text-muted-foreground">
                {maiorAbandono.de} → {maiorAbandono.para}
              </p>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {pct(maiorAbandono.taxa * 100, 1)} de queda · {num(maiorAbandono.perdidos)} não avançaram
              </p>
              {maiorAbandono.estimado && (
                <p className="mt-1.5 text-[10px] leading-snug text-amber-200/80">
                  Inclui etapa estimada — a conversão oficial é só visitas → pedidos.
                </p>
              )}
            </div>
          )}

          <dl className="grid grid-cols-2 gap-2 text-xs">
            {[
              [
                "Visitas sem compra (estim.)",
                `${num(Math.max(0, d.visitas - d.unidades), 0)} · ${pct((Math.max(0, d.visitas - d.unidades) / d.visitas) * 100, 1)}`,
              ],
              ["Faturamento", brl(d.fat)],
              ["Ticket / unidade", brl(ticket, true)],
              ["Receita / visita", brl(receitaVisita, true)],
              ["BPC médio", d.bpcMedio != null ? num(d.bpcMedio, 2) : "Sem dado"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-[11px] text-muted-foreground">{k}</dt>
                <dd className="font-medium tabular-nums text-foreground">
                  <NumeroAnimado valor={String(v)} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {custId && <FunilAnunciosAbc custId={custId} datas={kpis.map((k) => k.date).filter((x): x is string => !!x)} />}
    </section>
  );
}
