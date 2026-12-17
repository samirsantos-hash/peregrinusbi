import { useEffect, useRef, useState } from "react";
import { lojas } from "./data";

const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const br = (d: Date) => d.toLocaleDateString("pt-BR");
const FIM = new Date(2027, 11, 31);
const ATALHOS: [string, Date][] = [
  ["7D", new Date(2027, 11, 25)],
  ["15D", new Date(2027, 11, 17)],
  ["30D", new Date(2027, 11, 2)],
  ["90D", new Date(2027, 9, 3)],
  ["Ano 2027", new Date(2027, 0, 1)],
];

// Fecha o painel ao clicar fora ou apertar Esc
function useFechar(fechar: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) fechar(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [fechar]);
  return ref;
}

function BuscaLoja() {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [loja, setLoja] = useState<(typeof lojas)[number] | null>(null);
  const ref = useFechar(useRef(() => { setAberto(false); setBusca(""); }).current);

  const termo = busca.trim().toLowerCase();
  const resultado = lojas.filter((l) => l.nickname.toLowerCase().includes(termo) || l.custId.includes(termo));
  const escolher = (l: (typeof lojas)[number] | null) => { setLoja(l); setBusca(""); setAberto(false); };

  return (
    <div className="pg-campo" ref={ref}>
      <label htmlFor="pg-loja">Loja</label>
      <div className="pg-input">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input
          id="pg-loja"
          autoComplete="off"
          placeholder="Buscar por nickname ou Cust ID"
          value={aberto ? busca : loja ? `${loja.nickname} · ${loja.custId}` : ""}
          onFocus={() => setAberto(true)}
          onChange={(e) => { setBusca(e.target.value); setAberto(true); }}
          onKeyDown={(e) => { if (e.key === "Enter" && aberto && resultado[0]) escolher(resultado[0]); }}
        />
      </div>
      {aberto && (
        <div className="pg-pop pg-lista">
          <button type="button" onClick={() => escolher(null)}><b>Todas as lojas</b></button>
          {resultado.map((l) => (
            <button type="button" key={l.custId} onClick={() => escolher(l)}><b>{l.nickname}</b><span>{l.custId}</span></button>
          ))}
          {resultado.length === 0 && <p>Nenhuma loja encontrada</p>}
        </div>
      )}
    </div>
  );
}

function Calendario() {
  const [aberto, setAberto] = useState(false);
  const [de, setDe] = useState(new Date(2027, 0, 1));
  const [ate, setAte] = useState<Date | null>(FIM);
  const [mes, setMes] = useState(new Date(2027, 11, 1));
  const ref = useFechar(useRef(() => setAberto(false)).current);

  const ano = mes.getFullYear();
  const m = mes.getMonth();
  const vazios = new Date(ano, m, 1).getDay();
  const dias = new Date(ano, m + 1, 0).getDate();

  const clicar = (d: Date) => {
    if (ate || d < de) { setDe(d); setAte(null); }
    else { setAte(d); setAberto(false); }
  };

  return (
    <div className="pg-campo" ref={ref}>
      <label>Período</label>
      <button type="button" className="pg-input" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
        <span>{br(de)} – {ate ? br(ate) : "selecione"}</span>
      </button>
      {aberto && (
        <div className="pg-pop pg-cal">
          <div className="pg-atalhos">
            {ATALHOS.map(([nome, inicio]) => (
              <button type="button" key={nome} onClick={() => { setDe(inicio); setAte(FIM); setMes(new Date(2027, 11, 1)); setAberto(false); }}>{nome}</button>
            ))}
          </div>
          <div className="pg-mes">
            <button type="button" aria-label="Mês anterior" onClick={() => setMes(new Date(ano, m - 1, 1))}>‹</button>
            <b>{MESES[m]} {ano}</b>
            <button type="button" aria-label="Próximo mês" onClick={() => setMes(new Date(ano, m + 1, 1))}>›</button>
          </div>
          <div className="pg-dias">
            {["D","S","T","Q","Q","S","S"].map((d, i) => <span key={i}>{d}</span>)}
            {Array.from({ length: vazios }, (_, i) => <i key={`v${i}`} />)}
            {Array.from({ length: dias }, (_, i) => {
              const d = new Date(ano, m, i + 1);
              const ponta = +d === +de || (ate && +d === +ate);
              const meio = ate && d > de && d < ate;
              return (
                <button type="button" key={i} className={ponta ? "ponta" : meio ? "meio" : ""} onClick={() => clicar(d)}>{i + 1}</button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Filtros() {
  return (
    <div className="pg-filtros">
      <BuscaLoja />
      <Calendario />
    </div>
  );
}
