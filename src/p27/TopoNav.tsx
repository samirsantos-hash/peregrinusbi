import { useNavigate } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RAMOS_ACESSOS, GRUPOS_ACESSOS, destinoAcesso, type AcessoArvore } from "@/config/arvoreAcessos";
import { usePermissoes } from "@/hooks/usePermissoes";
import { SECAO_PERMISSAO, subanalisesDoNivel } from "@/lib/permissoes";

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

/** Menu em pílula do painel 2027: mesmas regras de permissão do menu lateral. */
export default function TopoNav({ consultantAccess = false, redeAccess = false, custId, contaId, ativa, subativa, onSubChange, onChange, alertas }: Props) {
  const { pode, data: estado, master } = usePermissoes();
  const limite = subanalisesDoNivel(estado?.permissoes, master);
  const navigate = useNavigate();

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
    if (sub.caminho) navigate(destinoAcesso(sub, custId, contaId));
    else onSubChange?.(sub.secao ?? id, sub.subaba ?? sub.id);
  };

  return (
    <nav aria-label="Seções do painel" className="p27-nav">
      {GRUPOS_ACESSOS.map((g) => {
        const lista = secoes(g.ids);
        if (!lista.length) return null;
        return (
          <DropdownMenu key={g.titulo} modal={false}>
            <DropdownMenuTrigger className={g.ids.includes(ativa) ? "ativo" : ""}>
              {g.titulo}
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="p27-menu">
              {lista.map(({ id, tab, subs }, i) => (
                <div key={id}>
                  {i > 0 && <DropdownMenuSeparator />}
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
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
      {pode("integracoes.visualizar") && <button type="button" onClick={() => navigate("/integracoes")}>Integração</button>}
      {pode("alertas.visualizar") && (
        <button type="button" className={ativa === "alertas-riscos" ? "ativo" : ""} onClick={() => onChange("alertas-riscos")}>
          Alertas{alertas ? <b>{alertas}</b> : null}
        </button>
      )}
    </nav>
  );
}
