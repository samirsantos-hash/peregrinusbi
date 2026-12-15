import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { requireEnv } from './env.ts';

export function segredoRotina(req: Request) {
  const recebido = req.headers.get('x-refresh-secret') ?? '';
  const esperado = Deno.env.get('REFRESH_TRIGGER_SECRET') ?? '';
  if (!esperado || recebido.length !== esperado.length) return false;
  let diferente = 0; for (let i = 0; i < esperado.length; i++) diferente |= recebido.charCodeAt(i) ^ esperado.charCodeAt(i);
  return diferente === 0;
}
/** Always validates identity; never treats apikey or an unverified JWT as a service exception. */
export async function exigirPermissao(req: Request, permissoes: string | string[], rotina = false): Promise<Response | null> {
  if (rotina && segredoRotina(req)) return null;
  const auth = req.headers.get('Authorization') ?? '';
  const negar = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (!auth.startsWith('Bearer ')) return negar(401, 'Faça login.');
  const cliente = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } } });
  const { data, error } = await cliente.auth.getUser();
  if (error || !data.user) return negar(401, 'Faça login.');
  const lista = Array.isArray(permissoes) ? permissoes : [permissoes];
  const { data: permitido, error: erro } = await cliente.rpc('usuario_tem_alguma_permissao', { p_permissoes: lista });
  return erro || permitido !== true ? negar(403, 'Esta função não foi liberada pela conta master.') : null;
}
export function permissaoAcao(acao: string, dados: Record<string, unknown>): string | null {
  if (acao === 'preco.alterar') return 'preco.alterar';
  if (acao === 'ads') {
    const tipo = String(dados.tipo ?? '');
    if (['campanha_criar', 'campanha_editar'].includes(tipo)) return 'publicidade.campanhas';
    if (['grupos_incluir', 'grupos_status', 'grupos_remover'].includes(tipo)) return 'publicidade.anuncios';
  }
  if (acao === 'promocao') {
    const tipo = String(dados.acao ?? '');
    if (['sair', 'cupom_excluir'].includes(tipo)) return 'promocoes.remover';
    if (['aderir', 'alterar', 'cupom_criar'].includes(tipo)) return 'promocoes.aplicar';
  }
  return null;
}
/** Store scope for imports: routine secret, master or the automatic-store group sees all (new cust_ids included); others only their allowed cust_ids. */
export async function escopoImportacao(req: Request): Promise<(cust: string) => boolean> {
  if (segredoRotina(req)) return () => true;
  const auth = req.headers.get('Authorization') ?? '';
  const cliente = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } } });
  const { data: master } = await cliente.rpc('is_super_admin');
  if (master === true) return () => true;
  // Quem recebe lojas novas automaticamente precisa poder criá-las: uma loja nova nunca está na lista de liberadas.
  const { data: quem } = await cliente.auth.getUser();
  if (quem?.user) {
    const servidor = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'));
    const { data: grupo } = await servidor.from('lojas_acesso_automatico').select('user_id').eq('user_id', quem.user.id).maybeSingle();
    if (grupo) return () => true;
  }
  const { data } = await cliente.rpc('get_allowed_cust_ids');
  const permitidos = new Set(((data as string[] | null) ?? []).map((c) => String(c).trim()));
  return (cust: string) => permitidos.has(String(cust).trim().replace(/[.,]0$/, ''));
}
