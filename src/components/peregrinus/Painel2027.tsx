import { useEffect, useState } from "react";
import { abas, ads, kpis, topAnuncios } from "./data";
import Filtros from "./Filtros";
import GraficoProjetado from "./GraficoProjetado";
import "./painel2027.css";

const LARGURA = 1600;

export default function Painel2027() {
  const [zoom, setZoom] = useState(1);

  // Mantém as proporções do layout de 1600px em telas menores
  useEffect(() => {
    const ajustar = () => setZoom(Math.min(1, document.documentElement.clientWidth / LARGURA));
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, []);

  return (
    <div className="pg-fundo">
      <div className="pg" style={{ zoom }}>
        <div className="pg-frame">
          <header>
            <div className="pg-brand">peregrinus</div>
            <nav>
              {abas.map((a, i) => (
                <span key={a} className={i === 0 ? "on" : ""}>{a}</span>
              ))}
            </nav>
            <div className="pg-btn">Exportar relatório →</div>
          </header>

          <section className="pg-hero">
            <div className="pg-esq">
              <Filtros />
              <div className="pg-kpis">
                {kpis.map((k) => (
                  <div className="pg-kpi" key={k.label}>
                    <label>{k.label}</label>
                    <strong>{k.valor}</strong>
                    <em className={k.alta ? "up" : "down"}>{k.delta}</em>
                  </div>
                ))}
              </div>
            </div>

            <div className="pg-ads">
              <label>Product Ads · 2027</label>
              <strong>ACOS {ads.acos}</strong>
              <em>Receita atribuída sobre o investimento</em>
              <div className="pg-glass">
                {ads.linhas.map(([nome, valor]) => (
                  <div className="pg-line" key={nome}><span>{nome}</span><b>{valor}</b></div>
                ))}
              </div>
            </div>
          </section>

          <section className="pg-grid">
            <GraficoProjetado />

            <div className="pg-card">
              <h2>Top anúncios</h2>
              <span className="pg-cap">Acumulado no ano</span>
              <table>
                <thead>
                  <tr><th>Produto</th><th>Receita</th><th>Unid.</th><th>Conv.</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {topAnuncios.map((r) => (
                    <tr key={r.produto}>
                      <td>{r.produto}</td><td>{r.receita}</td><td>{r.unid}</td><td>{r.conv}</td>
                      <td><span className={`pg-tag ${r.tom}`}>{r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <footer><span>Simulação com dados fictícios</span><span>Ecom by Peregrinus</span></footer>
        </div>
      </div>
    </div>
  );
}
