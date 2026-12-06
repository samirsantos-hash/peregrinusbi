import { tokenAtual } from "./mlTokenAtual.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buscarMl } from "./mlHttp.ts";
import { lerPergunta } from "./mlPerguntas.ts";
import { entraNaBusca, lerAnuncio } from "./mlAnuncios.ts";
import { completarAnuncios, gravarPerguntas } from "./mlPerguntasDb.ts";
import {
  AVISO_POR_TOPICO,
  type AvisoMl,
  caminhoRecurso,
  chaveDedupe,
  recursoDoTopico,
  topicoAceito,
} from "./mlGestao.ts";

type Admin = SupabaseClient;

export async function persistirEProcessar(admin: Admin, aviso: AvisoMl, payload: unknown): Promise<"novo" | "duplicado"> {
  // Unsigned provider notices: store only for connected active accounts, so forged notices for unknown users leave no trace.
  const { data: contaAtiva } = await admin.from("ml_accounts").select("id").eq("ml_user_id", aviso.userId).eq("status", "active").maybeSingle();
  if (!contaAtiva) return "duplicado";
  if (!recursoDoTopico(aviso.topic, aviso.resource)) return "duplicado";
  // Per-store rate cap: bursts beyond the provider's normal volume are dropped before any token use.
  const umMinuto = new Date(Date.now() - 60_000).toISOString();
  const { count } = await admin.from("ml_webhook_events").select("id", { count: "exact", head: true })
    .eq("ml_user_id", aviso.userId).gte("recebido_em", umMinuto);
  if ((count ?? 0) >= 300) return "duplicado";
  const dedupe = chaveDedupe(aviso);
  const { data, error } = await admin
    .from("ml_webhook_events")
    .insert({
      dedupe_key: dedupe,
      topic: aviso.topic,
      resource: aviso.resource,
      ml_user_id: aviso.userId,
      application_id: aviso.applicationId,
      payload,
      status: "recebido",
    })
    .select("id")
    .maybeSingle();

  if (error?.code === "23505") return "duplicado";
  if (error || !data) throw new Error(error?.message ?? "falha ao gravar o aviso");
  await processarEvento(admin, data.id);
  return "novo";
}

async function marcar(
  admin: Admin,
  id: string,
  campos: Record<string, unknown>,
) {
  await admin.from("ml_webhook_events").update({ ...campos, processado_em: new Date().toISOString() }).eq("id", id);
}

export async function processarEvento(admin: Admin, eventId: string) {
  const { data: ev } = await admin
    .from("ml_webhook_events")
    .select("id, topic, resource, ml_user_id, status")
    .eq("id", eventId)
    .maybeSingle();
  if (!ev || ev.status !== "recebido") return;

  const { data: conta } = await admin
    .from("ml_accounts")
    .select("id, status")
    .eq("ml_user_id", ev.ml_user_id)
    .eq("status", "active")
    .maybeSingle();
  if (!conta) {
    await marcar(admin, ev.id, { status: "ignorado", erro: "Conta não conectada." });
    return;
  }

  const caminho = caminhoRecurso(ev.resource);
  if (!caminho || !recursoDoTopico(ev.topic, ev.resource)) {
    await marcar(admin, ev.id, { status: "ignorado", account_id: conta.id, erro: "Recurso fora dos tópicos desta etapa." });
    return;
  }

  const tok = await tokenAtual(admin, conta.id);
  if (!tok?.access_token || Date.parse(tok.expires_at) <= Date.now()) {
    await marcar(admin, ev.id, { status: "erro", account_id: conta.id, codigo_ml: "invalid_token", erro: "A autorização da conta expirou. Conecte de novo." });
    return;
  }

  const sep = caminho.includes("?") ? "&" : "?";
  const sufixo = ev.topic === "questions" ? `${sep}api_version=4`
    : ev.topic === "items" ? `${sep}include_attributes=all`
    : caminho.startsWith("/seller-promotions/") && !caminho.includes("app_version") ? `${sep}app_version=v2`
    : "";
  const resposta = await buscarMl(`https://api.mercadolibre.com${caminho}${sufixo}`, tok.access_token);
  if (!resposta.ok) {
    await marcar(admin, ev.id, { status: "erro", account_id: conta.id, codigo_ml: resposta.codigo, erro: resposta.erro });
    return;
  }

  // Only act on resources the store's own token confirms belong to that store.
  const r = (resposta.json ?? {}) as Record<string, unknown>;
  const dono = r.seller_id ?? (r.seller as { id?: unknown } | undefined)?.id;
  if (dono != null && String(dono) !== String(ev.ml_user_id)) {
    await marcar(admin, ev.id, { status: "ignorado", account_id: conta.id, erro: "Recurso não pertence a esta conta." });
    return;
  }

  if (ev.topic === "questions") {
    const pergunta = lerPergunta(resposta.json);
    if (pergunta) {
      try {
        await gravarPerguntas(admin, conta.id, [pergunta]);
        if (pergunta.item_id) await completarAnuncios(admin, conta.id, tok.access_token, [pergunta.item_id]);
      } catch (e) {
        console.error("pergunta do aviso não gravada", e instanceof Error ? e.message : e);
      }
    }
  }

  if (ev.topic === "items") {
    const anuncio = lerAnuncio(resposta.json);
    if (anuncio) {
      const { error } = entraNaBusca(anuncio.status)
        ? await admin.from("ml_listings").upsert({ ...anuncio, account_id: conta.id, synced_at: new Date().toISOString() })
        : await admin.from("ml_listings").delete().eq("item_id", anuncio.item_id).eq("account_id", conta.id);
      if (error) console.error("anúncio do aviso não gravado", error.message);
    }
  }

  await marcar(admin, ev.id, { status: "processado", account_id: conta.id, recurso: resposta.json, erro: null, codigo_ml: null });

  if (!topicoAceito(ev.topic) || ev.topic === "items" || ev.topic === "price_suggestion") return;
  const aviso = AVISO_POR_TOPICO[ev.topic];
  const { data: destinos } = await admin.rpc("ml_destinatarios_conta", { p_account_id: conta.id });
  // Junta avisos repetidos: quem já tem aviso não lido do mesmo tipo e loja na última hora não recebe outro.
  const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: recentes } = await admin.from("notifications").select("user_id")
    .eq("account_id", conta.id).eq("tipo", aviso.tipo).is("lida_em", null).gte("criado_em", desde);
  const jaAvisados = new Set((recentes ?? []).map((r: { user_id: string }) => r.user_id));
  const linhas = (destinos ?? []).filter((d: { user_id: string }) => !jaAvisados.has(d.user_id)).map((d: { user_id: string }) => ({
    user_id: d.user_id,
    account_id: conta.id,
    tipo: aviso.tipo,
    titulo: aviso.titulo,
    corpo: aviso.titulo,
    payload: { topic: ev.topic, resource: ev.resource },
  }));
  if (linhas.length) await admin.from("notifications").insert(linhas);
}

export function adminClient(url: string, key: string) {
  return createClient(url, key);
}
