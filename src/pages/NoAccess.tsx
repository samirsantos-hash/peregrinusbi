import { useEffect } from "react";
import { motion } from "framer-motion";
import { ShieldAlert, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useSellers } from "@/hooks/useSellerData";
import { useNavigate } from "react-router-dom";

const NoAccess = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { data, isSuccess, isError, isFetching, refetch } = useSellers();

  useEffect(() => {
    void refetch();
    const timer = window.setInterval(() => { void refetch(); }, 30_000);
    return () => window.clearInterval(timer);
  }, [refetch]);

  useEffect(() => {
    if (isSuccess && !isFetching && data && data.length > 0) {
      navigate("/", { replace: true });
    }
  }, [isSuccess, isFetching, data, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-8 w-full max-w-md text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-warning mx-auto" />
        <h1 className="text-xl font-bold">{isError ? "Não foi possível conferir seu acesso" : "Painel em Processamento"}</h1>
        <p className="text-sm text-muted-foreground">
          {isError ? "A leitura não foi concluída. Tente novamente; isso não significa que suas lojas foram removidas." : "Aguardando o vínculo das lojas e a aprovação das áreas do seu plano."}
        </p>
        <p className="text-xs text-muted-foreground">
          {isError ? "Se o problema continuar, avise o responsável pela sua conta." : "O responsável pela sua conta pode conferir os vínculos e as liberações."}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => { void refetch(); }} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />Conferir acesso
          </Button>
          <Button variant="outline" onClick={signOut}>Sair</Button>
        </div>
      </motion.div>
    </div>
  );
};

export default NoAccess;
