import { useState } from "react";
import "./painel2027.css";
import { abas, kpis, ads, lojas, faturamentoMensal, projetadoMensal, topAnuncios } from "./data";

function Grafico() {
  const W = 1480, H = 260, pad = 32, max = 150;
  const x = (i: number) => pad + (i * (W - pad * 2)) / 11;
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const real = faturamentoMensal.map(([, v], i) => `${x(i)},${y(v)}`).join(" ");
  const proj = projetadoMensal.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const varPct = faturamentoMensal.map(([, v], i) => (v / projetadoMensal[i] - 1) * 100);
  const yv = (p: number) => H - pad - ((p + 15) / 30) * (H - pad * 2);
  const curva = varPct.map((p, i) => `${x(i)},${yv(p)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Realizado x projetado">
      <polyline points={proj} fill="none" stroke="#A9B4C6" strokeWidth={2} strokeDasharray="6 6" />
      <polyline points={real} fill="none" stroke="#0E7F51" strokeWidth={3} />
      <polyline points={curva} fill="none" stroke="#1B2433" strokeWidth={1.5} opacity={0.5} />
      {faturamentoMensal.map(([m, v], i) => (
        <g key={m}>
          <circle cx={x(i)} cy={y(v)} r={4} fill="#0E7F51" />
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={12} fill="#5F6E84">{m}</text>
        </g>
      ))}
    </svg>
  );
}

export default function Painel2027() {
  const [aba, setAba] = useState(abas[0]);
  const [busca, setBusca] = useState("");
  const [periodo, setPeriodo] = useState("");
  const loja = lojas.find((l) => busca && (l.nickname.toLowerCase().includes(busca.toLowerCase()) || l.custId.includes(busca)));
  return (
    <div className="p27">
      <div className="p27-frame">
        <header className="p27-top">
          <div className="p27-logo">Peregrinus <span>2027</span></div>
          <nav className="p27-menu">
            {abas.map((a) => <button key={a} className={a === aba ? "on" : ""} onClick={() => setAba(a)}>{a}</button>)}
          </nav>
          <button className="p27-btn">Exportar relatório</button>
        </header>
        <section className="p27-hero">
          <div className="p27-card">
            <div className="p27-filtros">
              <input list="p27-lojas" placeholder="Buscar loja por nickname ou Cust ID" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar loja" />
              <datalist id="p27-lojas">{lojas.map((l) => <option key={l.custId} value={l.nickname}>{l.custId}</option>)}</datalist>
              <input type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Período" />
              {loja && <span style={{ alignSelf: "center", fontSize: 12, color: "#5F6E84" }}>{loja.nickname} · {loja.custId}</span>}
            </div>
            <div className="p27-kpis">
              {kpis.map((k) => (
                <div className="p27-kpi" key={k.label}>
                  <small>{k.label}</small><b>{k.valor}</b>
                  <span className={k.alta ? "p27-up" : "p27-dn"}>{k.delta}</span>
                </div>
              ))}
            </div>
          </div>
          <aside className="p27-ads">
            <small>Product Ads · ACOS</small>
            <div className="big">{ads.acos}</div>
            <ul>{ads.linhas.map(([l, v]) => <li key={l}><span>{l}</span><b>{v}</b></li>)}</ul>
          </aside>
        </section>
        <section className="p27-card"><h3>Realizado x projetado (R$ mil)</h3><Grafico /></section>
        <section className="p27-card">
          <h3>Top anúncios</h3>
          <table>
            <thead><tr><th>Produto</th><th>Receita</th><th>Unid.</th><th>Conv.</th><th>Status</th></tr></thead>
            <tbody>{topAnuncios.map((t) => (
              <tr key={t.produto}><td>{t.produto}</td><td>{t.receita}</td><td>{t.unid}</td><td>{t.conv}</td><td><span className={`p27-tag ${t.tom}`}>{t.status}</span></td></tr>
            ))}</tbody>
          </table>
        </section>
        <footer className="p27-foot">Peregrinus · Painel 2027 · dados fictícios de demonstração</footer>
      </div>
    </div>
  );
}
