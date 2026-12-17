import { useLayoutEffect } from "react";

/**
 * Marca <html> e <body> com uma classe enquanto o componente está montado.
 * Substitui seletores `body:has(...)`: com eles, qualquer mudança na página
 * (ex.: medição de texto dos gráficos) obrigava o navegador a recalcular o
 * estilo do documento inteiro, travando a abertura das seções.
 */
export function MarcaDocumento({ classe }: { classe: string }) {
  useLayoutEffect(() => {
    const alvos = [document.documentElement, document.body];
    alvos.forEach((el) => el.classList.add(classe));
    return () => alvos.forEach((el) => el.classList.remove(classe));
  }, [classe]);
  return null;
}
