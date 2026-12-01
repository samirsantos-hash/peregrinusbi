import { useEffect, useRef } from "react";

// Topographic lines removed for speed; only static mist and glow remain.
export function AmbientePainel() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 0;
    let height = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      // Brilho ambiente suave na borda direita
      const gradienteLuz = ctx.createRadialGradient(width * 0.85, height * 0.45, 10, width * 0.85, height * 0.45, width * 0.45);
      gradienteLuz.addColorStop(0, "rgba(48, 209, 88, 0.05)");
      gradienteLuz.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gradienteLuz;
      ctx.fillRect(0, 0, width, height);
    };

    resize();
    // The canvas is a static glow. SVG/CSS own moving beams; repaint only on resize.
    draw();

    const onResize = () => { resize(); draw(); };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="painel-ambiente" aria-hidden="true">
      {/* Luz ambiente de fundo (Mist) */}
      <div className="painel-ambiente-fumaca" />

      <canvas ref={ref} className="painel-ambiente-chuva" />
    </div>
  );
}