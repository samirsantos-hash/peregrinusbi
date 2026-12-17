import { NIVEIS_CLIENTE, type NivelCliente } from "@/lib/permissoes";
import { pendenciasCriacao } from "@/lib/criacaoAcesso";
import { ChecklistPendencias } from "@/components/admin/ChecklistPendencias";
import { IconeIndicador, TextoComIcones } from "@/components/ds/IconeIndicador";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Loader2, UserPlus, Upload, Users, ArrowLeft, Trash2, FileText, Search, RotateCcw, Copy, CheckCircle, CalendarDays, Package, BarChart3, Gift, Store, Folder, KeyRound, PauseCircle, PlayCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePermissoes, rpcPermissoes } from '@/hooks/usePermissoes';
import PermissoesUsuario from '@/components/admin/PermissoesUsuario';
import { ShieldCheck } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import BatchUploadPanel from "@/components/dashboard/BatchUploadPanel";
import DataVerifierPanel from "@/components/dashboard/DataVerifierPanel";
import UserWalletSheet from "@/components/dashboard/UserWalletSheet";
import PortfolioManager from "@/components/portfolios/PortfolioManager";
import TokensDeAcessoTab from "@/components/admin/TokensDeAcessoTab";
import MercadoLivrePanel from "@/components/multilojas/MercadoLivrePanel";
import { Link2, Sparkles } from "lucide-react";
import RevisaoPlanilhaIA from "@/components/admin/RevisaoPlanilhaIA";
import PainelAvisos from '@/components/admin/PainelAvisos';
import { useDesenvolvedor } from '@/hooks/useDesenvolvedor';
import { Bell } from 'lucide-react';
import { format } from "date-fns";
import { cn, getEdgeFunctionErrorMessage } from "@/lib/utils";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SellerOption {
  id: string;
  nickname: string;
  custId: string;
}

type AppRole = "admin" | "user" | "gerente";

interface ManagedUser {
  id: string;
  userId: string;
  email: string;
  cnpj: string | null;
  allowed_cust_ids: string[];
  must_change_password: boolean;
  
  created_at: string;
  role: AppRole;
  desenvolvedor: boolean;
  master: boolean;
  revisado: boolean;
}

interface UploadLog {
  id: string;
  upload_type: string;
  rows_imported: number;
  uploaded_at: string;
  uploaded_by: string | null;
  status: "ok" | "warning" | "error" | string;
  notes: string | null;
}

const UPLOAD_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  cpp_mensal: { label: "CPP Mensal", color: "bg-neon-blue/10 text-neon-blue" },
  cpp_diarizada: { label: "CPP Diarizada", color: "bg-primary/10 text-primary" },
  live_listings: { label: "Live Listings", color: "bg-emerald/10 text-emerald" },
  elegibilidade: { label: "Elegibilidade", color: "bg-warning/10 text-warning" },
  elegibilidade_diarizada: { label: "Eleg. Diarizada", color: "bg-ec-laranja/10 text-ec-laranja" },
  meli_campaigns: { label: "Campanhas", color: "bg-ec-ink/10 text-foreground" },
};

const STATUS_BADGE: Record<string, { label: string; color: string }> = {
  ok: { label: "✓ Sucesso", color: "bg-emerald/15 text-emerald border border-emerald/30" },
  warning: { label: "⚠ Aviso", color: "bg-warning/15 text-warning border border-warning/30" },
  error: { label: "✕ Erro", color: "bg-destructive/15 text-destructive border border-destructive/30" },
};

const Admin = () => {
  const { user, isAdmin, isGerente, signOut } = useAuth();
  const { master, pode } = usePermissoes();
  const [permissoesUser, setPermissoesUser] = useState<ManagedUser | null>(null);
  const [buscaUsuario, setBuscaUsuario] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todos');
  const [filtroRevisao, setFiltroRevisao] = useState('todos');
  const { autorizado: isDesenvolvedor } = useDesenvolvedor();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [sellers, setSellers] = useState<SellerOption[]>([]);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [uploadLogs, setUploadLogs] = useState<UploadLog[]>([]);
  const [loading, setLoading] = useState(true);

  // New user form
  const [newEmail, setNewEmail] = useState("");
  const [newCnpj, setNewCnpj] = useState("");
  const [newRole, setNewRole] = useState<AppRole>("user");
  const [newNivel, setNewNivel] = useState<NivelCliente | "">("");
  const [pendencias, setPendencias] = useState<string[]>([]);
  const [selectedCustIds, setSelectedCustIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [sellerSearch, setSellerSearch] = useState("");
  const [createdPasswordDialog, setCreatedPasswordDialog] = useState<{ email: string; password: string } | null>(null);
  const [walletUser, setWalletUser] = useState<ManagedUser | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [sellersRes, usersRes, logsRes, rolesRes, estados] = await Promise.all([
      fetchAllRows<any>((from, to) =>
        supabase.from("sellers").select("id, nickname, cust_id").order("nickname").order("id").range(from, to)
      ),
      supabase.from("user_access_control").select("*").order("created_at", { ascending: false }),
      supabase.from("upload_logs").select("*").order("uploaded_at", { ascending: false }).limit(50),
      supabase.from("user_roles").select("user_id, role"),
      rpcPermissoes<{ user_id: string; revisado: boolean }[]>('usuarios_revisao').catch(() => []),
    ]);

    const rolesMap: Record<string, AppRole> = {};
    if (rolesRes.data) {
      for (const r of rolesRes.data) {
        if (!['admin', 'gerente', 'user'].includes(r.role)) continue;
        const role = r.role as AppRole;
        if (!rolesMap[r.user_id] || role === "admin") {
          rolesMap[r.user_id] = role;
        }
      }
    }

    if (sellersRes.data) {
      setSellers(sellersRes.data.map((s) => ({ id: s.id, nickname: s.nickname, custId: s.cust_id })));
    }
    if (usersRes.data) {
      setManagedUsers(
        usersRes.data.map((u: any) => ({
          id: u.id,
          userId: u.user_id,
          email: u.user_email,
          cnpj: u.cnpj,
          allowed_cust_ids: u.allowed_cust_ids || [],
          must_change_password: u.must_change_password,
          
          created_at: u.created_at,
          role: rolesMap[u.user_id] || "user",
          desenvolvedor: rolesRes.data?.some(r => r.user_id === u.user_id && r.role === 'desenvolvedor') ?? false,
          master: rolesRes.data?.some(r => r.user_id === u.user_id && r.role === 'super_admin') ?? false,
          revisado: estados.some(e => e.user_id === u.user_id && e.revisado),
        }))
      );
    }
    if (logsRes.data) {
      setUploadLogs(logsRes.data as UploadLog[]);
    }
    setLoading(false);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const faltas = pendenciasCriacao({ email: newEmail, role: newRole, lojas: selectedCustIds.length, nivel: newNivel });
    if (faltas.length) { setPendencias(faltas); return; }

    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: {
          action: "create_user",
          email: newEmail,
          cnpj: newCnpj || null,
          allowedCustIds: newRole === "admin" ? [] : selectedCustIds,
          role: newRole,
          nivel: newRole === "admin" ? undefined : newNivel,
        },
      });

      if (error) throw new Error(await getEdgeFunctionErrorMessage(error, "Falha ao criar usuário"));
      if (data?.error) throw new Error(data.error);

      setCreatedPasswordDialog({ email: newEmail, password: data.tempPassword });
      toast({ title: "Usuário criado com sucesso!" });
      setNewEmail("");
      setNewCnpj("");
      setNewRole("user");
      setNewNivel("");
      setSelectedCustIds([]);
      loadData();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
    setCreating(false);
  };

  const [pausedIds, setPausedIds] = useState<Set<string>>(new Set());
  const [pausing, setPausing] = useState<string | null>(null);

  const loadPaused = async () => {
    const { data } = await supabase.functions.invoke("admin-users", { body: { action: "list_paused" } });
    if (data?.ids) setPausedIds(new Set(data.ids));
  };

  useEffect(() => {
    if (isAdmin) void loadPaused();
  }, [isAdmin]);

  const handleTogglePause = async (userId: string, email: string, paused: boolean) => {
    if (!confirm(paused ? `Pausar o acesso de ${email}? A pessoa não conseguirá entrar até ser reativada.` : `Reativar o acesso de ${email}?`)) return;
    setPausing(userId);
    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "set_paused", targetUserId: userId, paused },
      });
      if (error) throw new Error(await getEdgeFunctionErrorMessage(error, "Falha ao alterar acesso"));
      if (data?.error) throw new Error(data.error);
      toast({ title: paused ? "Acesso pausado" : "Acesso reativado" });
      setPausedIds((prev) => {
        const next = new Set(prev);
        if (paused) next.add(userId); else next.delete(userId);
        return next;
      });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setPausing(null);
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    if (!confirm(`Remover acesso de ${email}?`)) return;
    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "delete_user", targetUserId: userId },
      });
      if (error) throw new Error(await getEdgeFunctionErrorMessage(error, "Falha ao remover usuário"));
      if (data?.error) throw new Error(data.error);
      toast({ title: "Usuário removido" });
      loadData();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
  };

  const handleResetPassword = async (userId: string, email: string) => {
    if (!confirm(`Gerar nova senha temporária para ${email}?`)) return;
    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "reset_password", targetUserId: userId },
      });
      if (error) throw new Error(await getEdgeFunctionErrorMessage(error, "Falha ao redefinir senha"));
      if (data?.error) throw new Error(data.error);
      setCreatedPasswordDialog({ email, password: data.tempPassword });
      toast({ title: "Nova senha gerada!" });
      loadData();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
  };

  const [changingRole, setChangingRole] = useState<string | null>(null);

  const handleChangeRole = async (userId: string, email: string, role: AppRole) => {
    const labels: Record<AppRole, string> = { admin: "Admin", gerente: "Gerente", user: "Consultor" };
    if (!confirm(`Alterar o perfil de ${email} para ${labels[role]}?`)) return;
    setChangingRole(userId);
    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "update_role", targetUserId: userId, role },
      });
      if (error) throw new Error(await getEdgeFunctionErrorMessage(error, "Falha ao alterar perfil"));
      if (data?.error) throw new Error(data.error);
      toast({ title: `Perfil alterado para ${labels[role]}` });
      await loadData();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
    setChangingRole(null);
  };

  const [visiblePasswords, setVisiblePasswords] = useState<Set<string>>(new Set());

  const togglePasswordVisibility = (id: string) => {
    setVisiblePasswords((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Senha copiada!" });
  };

  const toggleCustId = (custId: string) => {
    setSelectedCustIds((prev) =>
      prev.includes(custId) ? prev.filter((c) => c !== custId) : [...prev, custId]
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-neon-blue" />
      </div>
    );
  }

  // uploadSources removed — now handled by BatchUploadPanel

  return (
    <div className="min-h-screen">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="w-2 h-8 rounded-full bg-neon-blue" style={{ boxShadow: '0 0 12px hsl(199, 100%, 50%)' }} />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Painel Administrativo</h1>
              <p className="text-xs text-muted-foreground">Gestão de Usuários e Dados</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={signOut}>Sair</Button>
        </motion.div>

        <Tabs defaultValue={pode('usuarios.visualizar') ? 'users' : pode('carteiras.visualizar') ? 'portfolios' : pode('dados.visualizar') ? 'upload' : 'integracoes'} className="w-full">
          <TabsList className="glass-card w-full flex-wrap justify-start gap-1 p-1 bg-card/60 h-auto">
            {isDesenvolvedor && <TabsTrigger value="avisos" className="flex items-center gap-2 px-4 py-2.5 text-sm"><Bell className="h-4 w-4" /> Avisos do desenvolvedor</TabsTrigger>}
            {(master || pode('usuarios.visualizar')) && (
              <TabsTrigger value="users" className="flex items-center gap-2 px-4 py-2.5 text-sm rounded-lg">
                <Users className="w-4 h-4" />
                Gestão de Usuários
              </TabsTrigger>
            )}
            {pode('dados.visualizar') && (
              <TabsTrigger value="upload" className="flex items-center gap-2 px-4 py-2.5 text-sm rounded-lg">
                <Upload className="w-4 h-4" />
                Upload de Dados
              </TabsTrigger>
            )}
            {pode('carteiras.visualizar') && <TabsTrigger value="portfolios" className="flex items-center gap-2 px-4 py-2.5 text-sm rounded-lg">
              <Folder className="w-4 h-4" />
              Gestão de Carteiras
            </TabsTrigger>}
            {pode('integracoes.visualizar') && (
              <TabsTrigger value="tokens" className="flex items-center gap-2 px-4 py-2.5 text-sm rounded-lg">
                <KeyRound className="w-4 h-4" />
                Tokens de Acesso
              </TabsTrigger>
            )}
            {pode('dados.visualizar') && (
              <TabsTrigger value="revisao-ia" className="flex items-center gap-2 px-4 py-2.5 text-sm rounded-lg">
                <Sparkles className="w-4 h-4" />
                Revisão IA
              </TabsTrigger>
            )}
            {pode('integracoes.visualizar') && (
              <TabsTrigger value="integracoes" className="flex items-center gap-2 px-4 py-2.5 text-sm rounded-lg">
                <Link2 className="w-4 h-4" />
                Integrações
              </TabsTrigger>
            )}
          </TabsList>

          {isDesenvolvedor && <TabsContent value="avisos" className="mt-5"><PainelAvisos /></TabsContent>}
          <TabsContent value="users" className="mt-5 space-y-6">
            {/* Create User Form */}
            {pode('usuarios.criar') && <Card className="glass-card border-glass-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserPlus className="w-5 h-5 text-neon-blue" />
                  Novo Usuário
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateUser} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>E-mail do Cliente</Label>
                      <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="cliente@email.com" required />
                    </div>
                    <div className="space-y-2">
                      <Label>CNPJ</Label>
                      <Input value={newCnpj} onChange={(e) => setNewCnpj(e.target.value)} placeholder="00.000.000/0000-00" />
                    </div>
                    <div className="space-y-2">
                      <Label>Nível de Acesso</Label>
                      <Select value={newRole} onValueChange={(v) => setNewRole(v as AppRole)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">Consultor</SelectItem>
                          <SelectItem value="gerente">Gerente de Conta</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {newRole !== "admin" && <div className="space-y-2">
                    <Label>Nível do cliente *</Label>
                    <Select value={newNivel} onValueChange={(v) => setNewNivel(v as NivelCliente)}>
                        <SelectTrigger><SelectValue placeholder="Selecione o nível" /></SelectTrigger>
                        <SelectContent>
                          {NIVEIS_CLIENTE.map((n) => <SelectItem key={n.id} value={n.id}>{n.nome}</SelectItem>)}
                        </SelectContent>
                      </Select>
                  </div>}
                  <ChecklistPendencias pendencias={pendencias} onClose={() => setPendencias([])} />
                  {(newRole === "user" || newRole === "gerente") && <div className="space-y-2">
                    <Label>Lojas Autorizadas (CUST_ID)</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        value={sellerSearch}
                        onChange={(e) => setSellerSearch(e.target.value)}
                        placeholder="Pesquisar por Nickname ou Cust ID..."
                        className="pl-9"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      {selectedCustIds.length > 0 && (
                        <p className="text-xs text-muted-foreground">{selectedCustIds.length} loja(s) selecionada(s)</p>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => {
                          const filtered = sellers
                            .filter((s) => {
                              if (!sellerSearch) return true;
                              const q = sellerSearch.toLowerCase();
                              return s.nickname.toLowerCase().includes(q) || s.custId.toLowerCase().includes(q);
                            })
                            .map((s) => s.custId);
                          const allSelected = filtered.every((id) => selectedCustIds.includes(id));
                          if (allSelected) {
                            setSelectedCustIds((prev) => prev.filter((id) => !filtered.includes(id)));
                          } else {
                            setSelectedCustIds((prev) => [...new Set([...prev, ...filtered])]);
                          }
                        }}
                      >
                        {sellers
                          .filter((s) => {
                            if (!sellerSearch) return true;
                            const q = sellerSearch.toLowerCase();
                            return s.nickname.toLowerCase().includes(q) || s.custId.toLowerCase().includes(q);
                          })
                          .every((s) => selectedCustIds.includes(s.custId))
                          ? "Desmarcar Todos"
                          : "Selecionar Todos"}
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[240px] overflow-y-auto scrollbar-thin p-2 border border-border rounded-lg">
                      {sellers
                        .filter((s) => {
                          if (!sellerSearch) return true;
                          const q = sellerSearch.toLowerCase();
                          return s.nickname.toLowerCase().includes(q) || s.custId.toLowerCase().includes(q);
                        })
                        .map((s) => (
                        <label key={s.custId} className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 cursor-pointer text-sm">
                          <Checkbox
                            checked={selectedCustIds.includes(s.custId)}
                            onCheckedChange={() => toggleCustId(s.custId)}
                          />
                          <span className="font-medium">{s.nickname}</span>
                          <span className="text-muted-foreground text-xs font-mono">{s.custId}</span>
                        </label>
                      ))}
                    </div>
                  </div>}

                  {newRole === "admin" && (
                    <p className="text-xs text-muted-foreground bg-muted/30 border border-border rounded-lg p-3">
                      Administrador não é conta master. Novos usuários dependem de aprovação das funções e de vínculos de lojas.
                    </p>
                  )}

                  <Button type="submit" disabled={creating}>
                    {creating && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    <UserPlus className="w-4 h-4 mr-2" />
                    Criar Usuário
                  </Button>
                </form>
              </CardContent>
            </Card>}

            {/* Users List */}
            <Card className="glass-card border-glass-border">
              <CardHeader>
                <CardTitle className="text-lg">Usuários Cadastrados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                  <Input aria-label="Buscar usuários" placeholder="Buscar por e-mail…" value={buscaUsuario} onChange={e => setBuscaUsuario(e.target.value)} />
                  <Select value={filtroCategoria} onValueChange={setFiltroCategoria}><SelectTrigger aria-label="Categoria do usuário"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todas as categorias</SelectItem><SelectItem value="master">Master</SelectItem><SelectItem value="admin">Administrador</SelectItem><SelectItem value="gerente">Gerente</SelectItem><SelectItem value="user">Consultor</SelectItem></SelectContent></Select>
                  <Select value={filtroRevisao} onValueChange={setFiltroRevisao}><SelectTrigger aria-label="Situação da revisão"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todas as revisões</SelectItem><SelectItem value="pendente">Aguardando revisão</SelectItem><SelectItem value="revisado">Revisado</SelectItem></SelectContent></Select>
                </div>
                {managedUsers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum usuário cadastrado.</p>
                ) : (
                  <div className="space-y-3">
                    {managedUsers.filter(u => u.email.toLowerCase().includes(buscaUsuario.toLowerCase()) && (filtroCategoria === 'todos' || (filtroCategoria === 'master' ? u.master : !u.master && u.role === filtroCategoria)) && (filtroRevisao === 'todos' || (filtroRevisao === 'revisado' ? u.revisado && !u.master : !u.revisado && !u.master))).map((u) => (
                      <div key={u.id} className="flex flex-wrap gap-3 items-center justify-between p-3 border-b border-border even:bg-muted/20">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium">{u.email}</p>
                            {pausedIds.has(u.userId) && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider bg-warning/15 text-warning border border-warning/30">
                                Pausado
                              </span>
                            )}
                            <span className={cn(
                              "text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider",
                              u.role === "admin"
                                ? "bg-neon-blue/15 text-neon-blue border border-neon-blue/30"
                                : u.role === "gerente"
                                ? "bg-primary/15 text-primary border border-primary/30"
                                : "bg-muted/50 text-muted-foreground border border-border"
                            )}>
                              {u.master ? "Master" : u.role === "admin" ? "Administrador" : u.role === "gerente" ? "Gerente" : "Consultor"}
                            </span>
                            {u.desenvolvedor && <span className="text-xs font-medium text-foreground">Desenvolvedor</span>}
                            {!u.master && <span className="text-xs text-muted-foreground">{u.revisado ? 'Revisado' : 'Aguardando revisão'}</span>}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            CNPJ: {u.cnpj || "—"} · Lojas: {u.allowed_cust_ids.length}
                            {u.must_change_password && <span className="ml-2 text-warning">● Senha temporária</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {master && <Button variant="outline" size="sm" onClick={() => setPermissoesUser(u)}><ShieldCheck className="h-4 w-4 mr-2" />Permissões</Button>}
                          <Select
                            value={u.role}
                            onValueChange={(v) => handleChangeRole(u.userId, u.email, v as AppRole)}
                            disabled={!master || u.master || changingRole === u.userId}
                          >
                            <SelectTrigger className="h-8 w-[130px] text-xs" title="Alterar perfil de acesso">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">Consultor</SelectItem>
                              <SelectItem value="gerente">Gerente</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button disabled={!pode('carteiras.alterar') || u.master} variant="ghost" size="icon" title="Editar carteira de lojas" onClick={() => setWalletUser(u)}>
                            <Store className="w-4 h-4 text-emerald" />
                          </Button>
                          <Button disabled={!pode('usuarios.senhas') || u.master} variant="ghost" size="icon" title="Resetar senha" onClick={() => handleResetPassword(u.userId, u.email)}>
                            <RotateCcw className="w-4 h-4 text-neon-blue" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title={pausedIds.has(u.userId) ? "Reativar acesso" : "Pausar acesso"}
                            disabled={!pode('usuarios.pausar') || u.master || pausing === u.userId || u.userId === user?.id}
                            onClick={() => handleTogglePause(u.userId, u.email, !pausedIds.has(u.userId))}
                          >
                            {pausedIds.has(u.userId)
                              ? <PlayCircle className="w-4 h-4 text-emerald" />
                              : <PauseCircle className="w-4 h-4 text-warning" />}
                          </Button>
                          <Button disabled={!pode('usuarios.pausar') || u.master} variant="ghost" size="icon" title="Remover usuário" onClick={() => handleDeleteUser(u.userId, u.email)}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="upload" className="mt-5 space-y-6">
            <BatchUploadPanel onSuccess={loadData} />
            <DataVerifierPanel />

            {/* Upload Logs */}
            <Card className="glass-card border-glass-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="w-5 h-5 text-muted-foreground" />
                  Histórico de Uploads
                </CardTitle>
              </CardHeader>
              <CardContent>
                {uploadLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum upload registrado.</p>
                ) : (
                  <div className="overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data do Upload</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Usuário</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Linhas Importadas</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {uploadLogs.map((log) => {
                          const typeInfo = UPLOAD_TYPE_LABELS[log.upload_type] || { label: log.upload_type, color: "bg-muted/20 text-muted-foreground" };
                          const statusInfo = STATUS_BADGE[log.status] || { label: log.status, color: "bg-muted/20 text-muted-foreground" };
                          const userEmail = managedUsers.find((u) => u.userId === log.uploaded_by)?.email
                            || (log.uploaded_by === user?.id ? user?.email : null)
                            || (log.uploaded_by ? `${log.uploaded_by.slice(0, 8)}…` : "—");
                          return (
                            <TableRow key={log.id}>
                              <TableCell className="text-sm">
                                {format(new Date(log.uploaded_at), "dd/MM/yyyy HH:mm")}
                              </TableCell>
                              <TableCell>
                                <span className={`text-xs font-medium px-2 py-1 rounded-full ${typeInfo.color}`}>
                                  {typeInfo.label}
                                </span>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground max-w-[220px] truncate" title={userEmail}>
                                {userEmail}
                              </TableCell>
                              <TableCell>
                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${statusInfo.color}`} title={log.notes || undefined}>
                                  <TextoComIcones texto={statusInfo.label} />
                                </span>
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm">
                                {log.rows_imported.toLocaleString("pt-BR")}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="portfolios" className="mt-5">
            <PortfolioManager />
          </TabsContent>

          {pode('integracoes.visualizar') && (
            <TabsContent value="tokens" className="mt-5">
              <TokensDeAcessoTab />
            </TabsContent>
          )}

          {pode('dados.visualizar') && (
            <TabsContent value="revisao-ia" className="mt-5 space-y-4">
              <RevisaoPlanilhaIA />
            </TabsContent>
          )}

          {pode('integracoes.visualizar') && (
            <TabsContent value="integracoes" className="mt-5 space-y-4">
              <Card className="bg-card/60 border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Como convidar uma loja (Integração Peregrinus)</CardTitle>
                </CardHeader>
                <CardContent>
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-muted-foreground">
                    <li>No quadro <b>Convite Peregrinus para o lojista</b>, escreva o nome da loja.</li>
                    <li>Clique em <b>Gerar convite</b> e depois em <b>Copiar</b> ou <b>Enviar por WhatsApp</b>.</li>
                    <li>O lojista abre o link, vê a página da Peregrinus e clica em <b>Autorizar conexão Peregrinus</b>.</li>
                    <li>Ele entra no Mercado Livre com a <b>conta principal da loja</b> (colaborador não consegue autorizar) e clica em <b>Permitir</b>.</li>
                    <li>A loja aparece aqui como <b>Conectada</b>, e o histórico de 12 meses é importado em segundo plano.</li>
                  </ol>
                  <p className="mt-3 text-[11px] text-muted-foreground">
                    Cada convite vale 7 dias e funciona uma vez só. Se expirar, gere outro. Para conectar você mesmo, use o botão <b>Conectar conta Mercado Livre</b>.
                  </p>
                </CardContent>
              </Card>
              <MercadoLivrePanel />
            </TabsContent>
          )}
        </Tabs>

        {/* Password Dialog */}
        <AlertDialog open={!!createdPasswordDialog} onOpenChange={(open) => !open && setCreatedPasswordDialog(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-ok" />
                Senha Provisória Gerada
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-4 pt-2">
                  <p className="text-sm">
                    Usuário: <strong>{createdPasswordDialog?.email}</strong>
                  </p>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted border border-border">
                    <code className="text-lg font-mono font-bold tracking-widest flex-1">
                      {createdPasswordDialog?.password}
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (createdPasswordDialog?.password) {
                          navigator.clipboard.writeText(createdPasswordDialog.password);
                          toast({ title: "Senha copiada!" });
                        }
                      }}
                    >
                      <Copy className="w-4 h-4 mr-1" />
                      Copiar
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <IconeIndicador simbolo="⚠️" className="h-4 w-4 mr-1" /> Anote esta senha agora. O usuário deverá alterá-la no primeiro acesso. A senha expira em 48 horas.
                  </p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogAction>Entendido</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Wallet Sheet */}
        {permissoesUser && <PermissoesUsuario userId={permissoesUser.userId} email={permissoesUser.email} onClose={() => setPermissoesUser(null)} onSaved={() => void loadData()} />}
        {walletUser && (
          <UserWalletSheet
            open={!!walletUser}
            onOpenChange={(v) => { if (!v) setWalletUser(null); }}
            userId={walletUser.userId}
            userEmail={walletUser.email}
            currentCustIds={walletUser.allowed_cust_ids}
            sellers={sellers}
            onSaved={loadData}
          />
        )}
      </div>
    </div>
  );
};

export default Admin;
