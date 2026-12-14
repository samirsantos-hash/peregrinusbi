import PersistenciaCache from "@/components/PersistenciaCache";
import SaidaEmergencia from "@/components/SaidaEmergencia";
import { Toaster } from "@/components/ui/toaster";
import { lazy, Suspense } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { SoundProvider } from "@/hooks/useSoundFeedback";
import { TooltipProvider } from "@/components/ui/tooltip";
import { JuniorModeProvider } from "@/hooks/useJuniorMode";
import { ThemeProvider } from "@/hooks/useTheme";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlassPointer } from "@/components/ds/GlassPointer";
import { ChuvaPainel } from "@/components/chuva/ChuvaPainel";
import { IndicadorCarregamento } from "@/components/chuva/IndicadorCarregamento";
import BoasVindasLaser from "@/components/chuva/BoasVindasLaser";
import { QueryCache, MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import GuardaPermissao from '@/components/GuardaPermissao';
import { useLocation } from 'react-router-dom';
import { Loader2 } from "lucide-react";
import { MarcaDocumento } from "@/components/ds/MarcaDocumento";
import { useSessionTracker } from "@/hooks/useSessionTracker";
import ArvorePaginas from '@/components/dashboard/ArvorePaginas';
import { oauthReturnPath } from "@/lib/oauth-return-path";
import GuardaNivel from "./components/nivel/GuardaNivel";
import { ContextoNavegacaoProvider } from "./contexts/ContextoNavegacao";
import NotificationsBell from "./components/portfolios/NotificationsBell";
import RodapeInstitucional from "./components/RodapeInstitucional";
import AlertaInatividade from "./components/AlertaInatividade";
import { AuraBackground, AuraReveal } from "@/components/aura/AuraBackground";
import AvisosGlobais from '@/components/AvisosGlobais';
import { registrarAviso } from '@/lib/avisosDesenvolvedor';

const Index = lazy(() => import("./pages/Index"));
const Painel2027 = lazy(() => import("./pages/Painel2027"));
const Auth = lazy(() => import("./pages/Auth"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const Admin = lazy(() => import("./pages/Admin"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const NoAccess = lazy(() => import("./pages/NoAccess"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Setup = lazy(() => import("./pages/Setup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const ConectarConvite = lazy(() => import("./pages/ConectarConvite"));
const CppDashboard = lazy(() => import("./pages/CppDashboard"));
const GestaoCarteira = lazy(() => import("./pages/GestaoCarteira"));
const Carteira = lazy(() => import("./pages/Carteira"));
const Multilojas = lazy(() => import("./pages/Multilojas"));
const Integracoes = lazy(() => import("./pages/Integracoes"));
const Perguntas = lazy(() => import("./pages/Perguntas"));
const Anuncios = lazy(() => import("./pages/Anuncios"));
const Mercado = lazy(() => import("./pages/Mercado"));
const Publicidade = lazy(() => import("./pages/Publicidade"));
const N0Carteira = lazy(() => import("./pages/nivel/N0Carteira"));
const N1Grupo = lazy(() => import("./pages/nivel/N1Grupo"));
const N2Loja = lazy(() => import("./pages/nivel/N2Loja"));
const N3Programas = lazy(() => import("./pages/nivel/N3Programas"));
const N4Categoria = lazy(() => import("./pages/nivel/N4Categoria"));
const N5Anuncio = lazy(() => import("./pages/nivel/N5Anuncio"));

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (_error, query) => {
    if (!['developer-alerts', 'sou-desenvolvedor'].includes(String(query.queryKey[0]))) void registrarAviso('carregamento_falhou');
  } }),
  mutationCache: new MutationCache({ onError: () => { void registrarAviso('atualizacao_falhou'); } }),
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnMount: true,
    },
  },
});

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { pathname } = useLocation();
  const caminhos: Record<string, string | string[]> = { '/admin': ['usuarios.visualizar', 'carteiras.visualizar', 'dados.visualizar', 'integracoes.visualizar'], '/cpp': 'resumo.visualizar', '/gestao-carteira': 'carteiras.visualizar', '/carteira-dados': 'carteiras.visualizar', '/carteira': 'carteiras.visualizar', '/multilojas': 'multilojas.visualizar', '/integracoes': 'integracoes.visualizar', '/perguntas': 'perguntas.visualizar', '/anuncios': 'anuncios.visualizar', '/mercado': 'mercado.visualizar', '/publicidade': 'publicidade.visualizar' };
  const permissao = caminhos[pathname] ?? (pathname.startsWith('/lojas/') || pathname.startsWith('/grupos/') ? 'carteiras.visualizar' : undefined);
  const { user, loading, isAdmin, isGerente, mustChangePassword } = useAuth();
  useSessionTracker(user);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (mustChangePassword) return <Navigate to="/change-password" replace />;

  return (
    <div className="peregrinus-panel min-w-0">
      <MarcaDocumento classe="painel-ativo" />
      <ChuvaPainel />
      <div className="entrada-pagina">{permissao ? <GuardaPermissao permissao={permissao}>{['/anuncios', '/multilojas', '/perguntas', '/mercado', '/publicidade'].includes(pathname) ? <ArvorePaginas>{children}</ArvorePaginas> : children}</GuardaPermissao> : children}</div>
      <RodapeInstitucional />
    </div>
  );
}

const AppRoutes = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      {/* Fundo Glass Verde vem do CSS (ambiente fixo) */}
      <AuraReveal />
      <GlassPointer />
      <IndicadorCarregamento />
      <BoasVindasLaser />
      <div className="relative z-10">
      <Suspense fallback={<div role="status" aria-label="Carregando página" className="flex min-h-screen items-center justify-center"><Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-primary" /></div>}>
      <Routes>
      <Route path="/auth" element={user ? <Navigate to={oauthReturnPath(new URLSearchParams(window.location.search).get("next"))} replace /> : <Auth />} />
      <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/setup" element={<Setup />} />
      <Route path="/conectar/:token" element={<ConectarConvite />} />
      <Route path="/change-password" element={user ? <ChangePassword /> : <Navigate to="/auth" replace />} />
      {/* Entrada única: "/" abre o painel direto, no consolidado da carteira do usuário. */}
      <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
      <Route path="/painel-2027" element={<ProtectedRoute><Painel2027 /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>} />
      <Route path="/cpp" element={<ProtectedRoute><CppDashboard /></ProtectedRoute>} />
      <Route path="/gestao-carteira" element={<ProtectedRoute><GestaoCarteira /></ProtectedRoute>} />
      <Route path="/carteira-dados" element={<ProtectedRoute><Carteira /></ProtectedRoute>} />
      <Route path="/carteira" element={<ProtectedRoute><GuardaNivel nivel={0}><N0Carteira /></GuardaNivel></ProtectedRoute>} />
      <Route path="/grupos/:grupoId" element={<ProtectedRoute><GuardaNivel nivel={1}><N1Grupo /></GuardaNivel></ProtectedRoute>} />
      <Route path="/lojas/:lojaId" element={<ProtectedRoute><GuardaNivel nivel={2}><N2Loja /></GuardaNivel></ProtectedRoute>} />
      <Route path="/lojas/:lojaId/programas/:programaId/categorias/:categoriaId" element={<ProtectedRoute><GuardaNivel nivel={4}><N4Categoria /></GuardaNivel></ProtectedRoute>} />
      <Route path="/lojas/:lojaId/anuncios/:mlb" element={<ProtectedRoute><GuardaNivel nivel={5}><N5Anuncio /></GuardaNivel></ProtectedRoute>} />
      <Route path="/multilojas" element={<ProtectedRoute><Multilojas /></ProtectedRoute>} />
      <Route path="/integracoes" element={<ProtectedRoute><Integracoes /></ProtectedRoute>} />
      <Route path="/perguntas" element={<ProtectedRoute><Perguntas /></ProtectedRoute>} />
      <Route path="/anuncios" element={<ProtectedRoute><Anuncios /></ProtectedRoute>} />
      <Route path="/mercado" element={<ProtectedRoute><Mercado /></ProtectedRoute>} />
      <Route path="/publicidade" element={<ProtectedRoute><Publicidade /></ProtectedRoute>} />
      <Route path="/lojas/:lojaId/programas" element={<ProtectedRoute><GuardaNivel nivel={3}><N3Programas /></GuardaNivel></ProtectedRoute>} />
      <Route path="/no-access" element={user ? <NoAccess /> : <Navigate to="/auth" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
      </Suspense>
      </div>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
    <PersistenciaCache>
    <SaidaEmergencia />
    <TooltipProvider>
      <SoundProvider>
        <ThemeProvider>
        <JuniorModeProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ContextoNavegacaoProvider>
              <AppRoutes />
              <NotificationsBell />
              <AlertaInatividade />
              <AvisosGlobais />
              <ThemeToggle />
            </ContextoNavegacaoProvider>
          </BrowserRouter>
        </JuniorModeProvider>
        </ThemeProvider>
      </SoundProvider>
    </TooltipProvider>
    </PersistenciaCache>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
