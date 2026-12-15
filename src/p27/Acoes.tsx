import { useState } from "react";
import { num } from "@/lib/format";
import { Button } from "@/components/ui/button";
import type { EligibilityItem } from "@/hooks/useEligibility";
import type { ListingQuality } from "@/hooks/useListingsQuality";
import type { LojaDiagnostico } from "@/hooks/useCarteiraConsolidado";
import { listarAcoes } from "./anuncios";

type Props = {
  sellerId?: string;
  estoque?: EligibilityItem[];
  qualidade?: ListingQuality[];
  lojas?: LojaDiagnostico[];
  onLoja: (sellerId: string) => void;
};

const NIVEL = ["critico", "atencao", "info"];

/** Camada 3: o que fazer agora. Com uma loja, anúncios; na carteira, lojas. */
export default function Acoes({ sellerId, estoque, qualidade, lojas = [], onLoja }: Props) {
  const [todos, setTodos] = useState(false);
  const acoes = sellerId ? listarAcoes(estoque ?? [], qualidade ?? []) : [];
  const total = sellerId ? acoes.length : lojas.length;
  const carregando = sellerId && (!estoque || !qualidade);
  const semBase = sellerId && !carregando && !estoque!.length && !qualidade!.length;
  const limite = todos ? undefined : 10;

  return (
    <div className="p27-cartao">
      <h2>{sellerId ? "Anúncios que pedem ação" : "Lojas que pedem ação"}</h2>
      <span className="p27-rotulo">{total} {sellerId ? "anúncios" : "lojas"} com alerta</span>
      {carregando ? (
        <p className="p27-aviso">Carregando anúncios…</p>
      ) : semBase ? (
        <p className="p27-aviso">Sem base de estoque e qualidade carregada para esta loja.</p>
      ) : !total ? (
        <p className="p27-aviso">Nenhum alerta nas bases carregadas.</p>
      ) : (
        <div className="p27-rolagem">
          <table className="p27-tabela">
            <thead>
              <tr>
                <th>{sellerId ? "Anúncio" : "Loja"}</th>
                <th>Alerta</th>
                <th>Próximo passo</th>
                {sellerId && <th>Pedidos 7d</th>}
              </tr>
            </thead>
            <tbody>
              {sellerId
                ? acoes.slice(0, limite).map((a) => (
                    <tr key={a.mlb}>
                      <td>
                        <a href={a.link} target="_blank" rel="noreferrer">{a.mlb}</a>
                        {a.nome && <small>{a.nome}</small>}
                      </td>
                      <td><span className={`p27-selo ${NIVEL[a.nivel]}`}>{a.alerta}</span></td>
                      <td>{a.passo}</td>
                      <td>{num(a.pedidos || null)}</td>
                    </tr>
                  ))
                : lojas.slice(0, limite).map((l) => (
                    <tr key={l.sellerId}>
                      <td><button type="button" onClick={() => onLoja(l.sellerId)}>{l.nickname}</button></td>
                      <td><span className={`p27-selo ${l.urgencia >= 80 ? "critico" : "atencao"}`}>{l.motivos[0]}</span></td>
                      <td>{l.acao}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}
      {total > 10 && (
        <Button variant="link" type="button" className="px-0" onClick={() => setTodos(!todos)}>
          {todos ? "Mostrar só 10" : `Ver os ${total}`}
        </Button>
      )}
    </div>
  );
}
