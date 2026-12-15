import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronDown, MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RAMOS_ACESSOS, GRUPOS_ACESSOS, destinoAcesso, type AcessoArvore } from "@/config/arvoreAcessos";
import { usePermissoes } from "@/hooks/usePermissoes";
import { SECAO_PERMISSAO, subanalisesDoNivel } from "@/lib/permissoes";
import { VISTAS, type Vista } from "./vistas";

type Props = {
  consultantAccess?: boolean;
  redeAccess?: boolean;
  custId?: string;
  contaId?: string;
  ativa: string;
  subativa?: string;
  onSubChange?: (secao: string, id: string) => void;
  onChange: (id: string) => void;
  alertas?: number;
};

/** Menu rápido do painel 2027: cada opção abre a lista das subseções. */
export default function TopoNav({ consultantAccess = false, redeAccess = false, custId, contaId, ativa, subativa, onSubChange, onChange, alertas }: Props) {
  const { pode, data: estado, master } = usePermissoes();
  const limite = subanalisesDoNivel(estado?.permissoes, master);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [aberta, setAberta] = useState<Vista | null>(null);
  const ref = useRef<HTMLElement>(null);
  const naVisao = ativa === "efficiency" && (subativa === "analise" || !subativa);
  const vista = naVisao ? params.get("vista") ?? "geral" : null;

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setAberta(null);
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", fora);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", fora);
    };
  }, [aberta]);

  const irPara = (destino: Vista, sec: string) => {
    setAberta(null);
    const next = new URLSearchParams(params);
    next.set("aba", "efficiency");
    next.delete("subaba");
    if (destino === "geral") next.delete("vista");
    else next.set("vista", destino);
    next.set("sec", sec);
    setParams(next, { replace: true });
  };

  const visivel = (a: AcessoArvore) =>
    pode(a.permissao) && (!a.consultor || consultantAccess) && (!a.rede || redeAccess) && (a.caminho !== "/anuncios" || pode("anuncios.visualizar"));
  const secoes = (ids: string[]) =>
    ids.flatMap((id) => {
      const tab = RAMOS_ACESSOS.find((t) => t.id === id);
      const subs = tab?.acessos.filter(visivel).filter((a) => !limite?.[id] || limite[id].includes(a.subaba ?? a.id)) ?? [];
      const liberada = SECAO_PERMISSAO[id] && pode(`${SECAO_PERMISSAO[id]}.visualizar`);
      return tab && (subs.length || liberada) ? [{ id, tab, subs }] : [];
    });
  const abrir = (id: string, sub: AcessoArvore) => {
    if (id === "efficiency" && (sub.subaba ?? sub.id) === "analise") irPara("geral", "placar");
    else if (sub.caminho) navigate(destinoAcesso(sub, custId, contaId));
    else onSubChange?.(sub.secao ?? id, sub.subaba ?? sub.id);
  };

  return (
    <nav ref={ref} aria-label="Seções do painel" className="p27-nav">
      {VISTAS.map((v) => {
        const itens = v.itens.filter((item) => pode(item.permissao));
        if (!itens.length) return null;
        const expandida = aberta === v.id;
        return (
          <div key={v.id} className="p27-item">
            <button type="button" className={vista === v.id ? "ativo" : ""} aria-expanded={expandida} aria-haspopup="true" onClick={() => setAberta(expandida ? null : v.id)}>
              {v.nome}
              <ChevronDown className="h-3 w-3" aria-hidden />
            </button>
            {expandida && (
              <div className="p27-lista" role="group" aria-label={v.nome}>
                {itens.map((item) => (
                  <button key={item.id} type="button" aria-current={vista === v.id && params.get("sec") === item.id ? "page" : undefined} onClick={() => irPara(v.id, item.id)}>
                    <i aria-hidden />
                    <span>{item.nome}<small>{item.desc}</small></span>
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className={naVisao ? "p27-mais" : "p27-mais ativo"} aria-label="Mais seções">
          <MoreHorizontal className="h-4 w-4" aria-hidden />
          {alertas && pode("alertas.visualizar") ? <b>{alertas}</b> : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="p27-menu">
          {GRUPOS_ACESSOS.map((g) =>
            secoes(g.ids).map(({ id, tab, subs }) => (
              <div key={id}>
                <DropdownMenuLabel>{tab.label}</DropdownMenuLabel>
                {subs.length ? (
                  subs.map((sub) => (
                    <DropdownMenuItem key={sub.id} data-ativo={ativa === id && subativa === sub.id ? "" : undefined} onSelect={() => abrir(id, sub)}>
                      {sub.label}
                    </DropdownMenuItem>
                  ))
                ) : (
                  <DropdownMenuItem onSelect={() => onChange(id)}>Abrir</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
              </div>
            )),
          )}
          {pode("integracoes.visualizar") && <DropdownMenuItem onSelect={() => navigate("/integracoes")}>Integração</DropdownMenuItem>}
          {pode("alertas.visualizar") && (
            <DropdownMenuItem onSelect={() => onChange("alertas-riscos")}>Alertas{alertas ? ` (${alertas})` : ""}</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
