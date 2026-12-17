import { useEffect } from "react";
import { useTheme } from "@/hooks/useTheme";

/** O painel 2027 é claro. Ativa o modo claro que o projeto já tem (regras `.light`). */
export default function ForcaClaro() {
  const { theme, toggle } = useTheme();
  useEffect(() => { if (theme === "dark") toggle(); }, [theme, toggle]);
  return null;
}
