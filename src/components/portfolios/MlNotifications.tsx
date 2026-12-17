import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { alertaMlAtivo, notificacoesMlVisiveis } from "@/lib/notificacoesMl";

interface MlNotification {
  id: string;
  titulo: string;
  corpo: string | null;
  criado_em: string;
  lida_em: string | null;
}

export default function MlNotifications({ userId, view, onCount }: {
  userId: string;
  view: "carteiras" | "alertas" | "historico";
  onCount: (count: number) => void;
}) {
  const [active, setActive] = useState<MlNotification[]>([]);
  const [history, setHistory] = useState<MlNotification[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now());
  const generation = useRef(0);

  const load = useCallback(async (historico: boolean, cursor?: MlNotification) => {
    const current = generation.current;
    setLoading(true);
    const { data, error: failure } = await supabase.rpc("ml_listar_notificacoes", {
      p_historico: historico,
      ...(cursor ? { p_antes: cursor.criado_em, p_antes_id: cursor.id } : {}),
    });
    if (current !== generation.current) return;
    setLoading(false);
    setError(Boolean(failure));
    if (failure) return;
    const rows = (data ?? []) as MlNotification[];
    if (historico) {
      setHistory((previous) => cursor ? [...previous, ...rows] : rows);
      setMore(rows.length === 30);
    } else {
      setActive(rows);
      setNow(Date.now());
    }
  }, [userId]);

  useEffect(() => {
    generation.current += 1;
    setActive([]);
    setHistory([]);
    void load(false);
    const timer = setInterval(() => { setNow(Date.now()); void load(false); }, 60_000);
    return () => { generation.current += 1; clearInterval(timer); };
  }, [load]);

  useEffect(() => {
    if (view === "historico") void load(true);
  }, [view, load]);

  const alerts = notificacoesMlVisiveis(active, false, now);
  const count = alerts.length;
  useEffect(() => { onCount(count); }, [count, onCount]);

  const markRead = async (id: string) => {
    const { error: failure } = await supabase.rpc("ml_notificacao_lida", { p_id: id });
    if (failure) { setError(true); return; }
    setActive((rows) => rows.filter((row) => row.id !== id));
    setHistory((rows) => rows.map((row) => row.id === id ? { ...row, lida_em: new Date().toISOString() } : row));
  };

  if (view === "carteiras") return null;
  const rows = notificacoesMlVisiveis(view === "historico" ? history : active, view === "historico", now);
  return (
    <div aria-label={view === "historico" ? "Histórico Mercado Livre" : "Alertas Mercado Livre"}>
      {error && <div className="p-3 text-xs text-destructive">Não foi possível conferir os avisos.
        <Button variant="link" size="sm" onClick={() => void load(view === "historico")}>Tentar novamente</Button>
      </div>}
      {loading && rows.length === 0 && <Loader2 aria-label="Carregando avisos" className="m-4 h-4 w-4 animate-spin text-muted-foreground" />}
      {!loading && !error && rows.length === 0 && <p className="p-4 text-center text-xs text-muted-foreground">{view === "historico" ? "Nenhum aviso no histórico." : "Nenhum alerta ativo."}</p>}
      <div className="divide-y divide-border/40">
        {rows.map((row) => (
          <div key={row.id} className="p-3">
            <p className="text-sm font-medium">{row.titulo}</p>
            {row.corpo && <p className="mt-1 text-xs text-muted-foreground">{row.corpo}</p>}
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(row.criado_em), { addSuffix: true, locale: ptBR })}</span>
              {view === "alertas" ? <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Marcar aviso como lido" title="Marcar como lido" onClick={() => void markRead(row.id)}><Check className="h-4 w-4" /></Button>
                : <span className="text-[10px] text-muted-foreground">{row.lida_em ? "Lido" : alertaMlAtivo(row.criado_em, row.lida_em, now) ? "Ativo" : "Encerrado"}</span>}
            </div>
          </div>
        ))}
      </div>
      {view === "historico" && more && <Button variant="ghost" size="sm" disabled={loading} className="w-full" onClick={() => void load(true, history[history.length - 1])}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Carregar mais"}</Button>}
    </div>
  );
}