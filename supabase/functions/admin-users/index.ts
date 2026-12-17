import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { exigirPermissao } from '../_shared/permissoes.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let pass = "";
  for (let i = 0; i < 10; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pass;
}

function mapAdminErrorMessage(message: string): string {
  if (message.includes("already been registered")) {
    return "Já existe um usuário com este e-mail.";
  }

  return message;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
      return new Response(JSON.stringify({ error: "Server configuration error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify caller is admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Validate the caller's JWT via the service-role client (uses JWKS)
    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: userError } = await adminClient.auth.getUser(token);
    if (userError || !callerUser) {
      console.error("Auth error:", userError?.message);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const callerId = callerUser.id;

    const body = await req.json();
    const { action } = body;

    // Allow users to finalize their own temporary-password flow
    if (action === "mark_password_changed") {
      const { userId } = body;

      if (!userId || userId !== callerId) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: updateAccessError } = await adminClient
        .from("user_access_control")
        .update({ must_change_password: false, temp_password_expires_at: null })
        .eq("user_id", userId);

      if (updateAccessError) {
        return new Response(JSON.stringify({ error: updateAccessError.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: masterData } = await adminClient.from('user_roles').select('role').eq('user_id', callerId).eq('role', 'super_admin').maybeSingle();
    const acoes: Record<string, string> = { create_user: 'usuarios.criar', reset_password: 'usuarios.senhas', delete_user: 'usuarios.pausar', set_paused: 'usuarios.pausar', list_paused: 'usuarios.visualizar', update_wallet: 'carteiras.alterar', grant_wallet_access: 'carteiras.alterar' };
    if (action === 'update_role' && !masterData) return new Response(JSON.stringify({ error: 'Somente master altera categorias.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    const requerida = acoes[action];
    if (requerida) { const negado = await exigirPermissao(req, requerida); if (negado) return negado; }
    if (!requerida && action !== 'update_role') return new Response(JSON.stringify({ error: 'Ação inválida.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    const alvos = [body.targetUserId, ...(Array.isArray(body.targetUserIds) ? body.targetUserIds : [])].filter(Boolean);
    for (const alvo of alvos) {
      const { data: alvoMaster } = await adminClient.from('user_roles').select('role').eq('user_id', alvo).eq('role', 'super_admin').maybeSingle();
      if (alvoMaster) return new Response(JSON.stringify({ error: 'Conta master protegida de alteração por este controle.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    if ((action === 'update_wallet' || action === 'grant_wallet_access') && !masterData) {
      const negar = (msg: string) => new Response(JSON.stringify({ error: msg }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      if (alvos.includes(callerId)) return negar('Não é possível alterar o próprio acesso às lojas.');
      const { data: proprio } = await adminClient.from('user_access_control').select('allowed_cust_ids').eq('user_id', callerId).maybeSingle();
      const meus = new Set(((proprio?.allowed_cust_ids as string[] | null) ?? []).map(String));
      const pedidos = [...(Array.isArray(body.custIds) ? body.custIds : []), ...(Array.isArray(body.allowedCustIds) ? body.allowedCustIds : [])].map(String);
      if (pedidos.some((c) => !meus.has(c))) return negar('Só é possível liberar lojas que já fazem parte do seu acesso.');
    }
    // Keep existing operational role checks for legacy accounts; reviewed grants can delegate actions.
    const { data: roleData } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData && !masterData && !requerida) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create_user") {
      const { email, cnpj, allowedCustIds, role, password, nivel } = body;
      const userRole = ["admin", "gerente"].includes(role) ? role : "user";
      if (userRole !== "admin" && !["tiro", "medius", "peritus"].includes(nivel)) return new Response(JSON.stringify({ error: "Selecione o nível." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (userRole !== 'user' && !masterData) return new Response(JSON.stringify({ error: 'Somente master atribui categorias administrativas.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

      const customPassword = typeof password === "string" ? password.trim() : "";
      if (customPassword && customPassword.length < 8) {
        return new Response(JSON.stringify({ error: "A senha deve ter no mínimo 8 caracteres." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const tempPassword = customPassword || generateTempPassword();
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

      console.log(`Creating user with role ${userRole}`);

      // Create auth user
      let { data: newUser, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { email },
      });

      // If the e-mail already exists, reuse the account: reset password + re-apply access
      let reused = false;
      if (createErr && createErr.message.includes("already been registered")) {
        const { data: existing } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const found = existing?.users?.find(
          (u: any) => (u.email || "").toLowerCase() === String(email).toLowerCase()
        );
        if (found) {
          reused = true;
          createErr = null as any;
          newUser = { user: found } as any;
        }
      }

      if (createErr) {
        console.error("Create user error:", createErr.message);
        return new Response(JSON.stringify({ error: mapAdminErrorMessage(createErr.message) }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const newUserId = newUser?.user?.id;
      if (!newUserId) {
        console.error("Create user error: resposta sem usuário");
        return new Response(JSON.stringify({ error: "Não foi possível criar ou localizar o usuário." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: jaMaster } = await adminClient.from('user_roles').select('role').eq('user_id', newUserId).eq('role', 'super_admin').maybeSingle();
      if (jaMaster) return new Response(JSON.stringify({ error: 'Conta master já existente; cadastro não altera seu acesso.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

      console.log(`User ${reused ? "reused" : "created"}: ${newUserId}, setting password in auth...`);

      // Force-set the password again to ensure it matches exactly
      const { error: updatePwErr } = await adminClient.auth.admin.updateUserById(newUserId, {
        password: tempPassword,
      });

      if (updatePwErr) {
        console.error("Password update error:", updatePwErr.message);
      }

      // Add user role (ignore duplicates)
      await adminClient
        .from("user_roles")
        .upsert({ user_id: newUserId, role: userRole }, { onConflict: "user_id,role" });

      // Create/update access control entry
      const accessRow = {
        user_id: newUserId,
        user_email: email,
        cnpj: cnpj || null,
        allowed_cust_ids: allowedCustIds,
        temp_password_expires_at: expiresAt,
        must_change_password: true,
      };
      const { data: existingAccess } = await adminClient
        .from("user_access_control")
        .select("id")
        .eq("user_id", newUserId)
        .maybeSingle();

      if (existingAccess) {
        await adminClient.from("user_access_control").update(accessRow).eq("id", existingAccess.id);
      } else {
        await adminClient.from("user_access_control").insert(accessRow);
      }

      // Aplica o nível escolhido (obrigatório para quem não é admin), como os presets de src/lib/permissoes.ts.
      if (userRole !== "admin") {
        const { data: catalogo } = await adminClient.from("permissao_catalogo").select("chave");
        const todas = (catalogo ?? []).map((c: any) => c.chave as string);
        const MEDIUS = ["resumo", "reputacao", "preco", "publicidade", "promocoes", "clips", "logistica", "qualidade", "anuncios", "perguntas", "full", "metas", "correlacoes", "alertas", "mercado", "relatorios"].map((f) => `${f}.visualizar`).concat("relatorios.exportar");
        const preset = nivel === "tiro" ? ["resumo.visualizar"] : nivel === "medius" ? MEDIUS : todas.filter((c) => !c.startsWith("usuarios."));
        const linhas = preset.filter((c) => todas.includes(c)).map((permissao) => ({ user_id: newUserId, permissao }));
        await adminClient.from("usuario_permissoes").delete().eq("user_id", newUserId);
        const { error: permErr } = await adminClient.from("usuario_permissoes").insert(linhas);
        if (permErr) console.error("Level permission error:", permErr.message);
      }

      console.log("User setup complete.");

      return new Response(
        JSON.stringify({ success: true, tempPassword, userId: newUserId, reused }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "reset_password") {
      const { targetUserId } = body;
      const newTempPassword = generateTempPassword();
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

      console.log(`Resetting password for user ${targetUserId}, new password length: ${newTempPassword.length}`);

      const { error: updateErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
        password: newTempPassword,
      });

      if (updateErr) {
        console.error("Reset password error:", updateErr.message);
        return new Response(JSON.stringify({ error: updateErr.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: dbUpdateErr } = await adminClient
        .from("user_access_control")
        .update({
          must_change_password: true,
          temp_password_expires_at: expiresAt,
        })
        .eq("user_id", targetUserId);

      if (dbUpdateErr) {
        console.error("DB update error:", dbUpdateErr.message);
      }

      console.log(`Password reset complete for ${targetUserId}`);

      return new Response(
        JSON.stringify({ success: true, tempPassword: newTempPassword }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "delete_user") {
      const { targetUserId } = body;
      await adminClient.from("user_access_control").delete().eq("user_id", targetUserId);
      await adminClient.from("user_roles").delete().eq("user_id", targetUserId);
      await adminClient.auth.admin.deleteUser(targetUserId);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "update_role") {
      const { targetUserId, role } = body;
      const allowedRoles = ["admin", "gerente", "user"];

      if (!targetUserId || !allowedRoles.includes(role)) {
        return new Response(JSON.stringify({ error: "targetUserId e role válidos são obrigatórios" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (targetUserId === callerId && role !== "admin") {
        return new Response(JSON.stringify({ error: "Você não pode remover o seu próprio acesso de admin." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: delErr } = await adminClient
        .from("user_roles")
        .delete()
        .eq("user_id", targetUserId)
        .in("role", allowedRoles);

      if (delErr) {
        return new Response(JSON.stringify({ error: delErr.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: insErr } = await adminClient
        .from("user_roles")
        .upsert({ user_id: targetUserId, role }, { onConflict: "user_id,role" });

      if (insErr) {
        return new Response(JSON.stringify({ error: insErr.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true, role }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "update_wallet") {
      const { targetUserId, allowedCustIds } = body;

      if (!targetUserId || !Array.isArray(allowedCustIds)) {
        return new Response(JSON.stringify({ error: "targetUserId and allowedCustIds are required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: updateErr } = await adminClient
        .from("user_access_control")
        .update({ allowed_cust_ids: allowedCustIds })
        .eq("user_id", targetUserId);

      if (updateErr) {
        console.error("Update wallet error:", updateErr.message);
        return new Response(JSON.stringify({ error: updateErr.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Concede acesso a usuários JÁ EXISTENTES: mescla os cust_ids da carteira
    // com a carteira atual de cada usuário (sem criar novo acesso/senha).
    if (action === "grant_wallet_access") {
      const { targetUserIds, custIds } = body;

      if (!Array.isArray(targetUserIds) || targetUserIds.length === 0 || !Array.isArray(custIds)) {
        return new Response(JSON.stringify({ error: "targetUserIds e custIds são obrigatórios" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const novos = custIds.map((c: unknown) => String(c)).filter(Boolean);
      const resultados: Array<{ userId: string; added: number; total: number }> = [];

      for (const userId of targetUserIds) {
        const { data: atual } = await adminClient
          .from("user_access_control")
          .select("allowed_cust_ids")
          .eq("user_id", userId)
          .maybeSingle();

        const existentes: string[] = (atual?.allowed_cust_ids as string[] | null) || [];
        const merged = [...new Set([...existentes, ...novos])];
        const added = merged.length - existentes.length;

        if (atual) {
          const { error: updErr } = await adminClient
            .from("user_access_control")
            .update({ allowed_cust_ids: merged })
            .eq("user_id", userId);
          if (updErr) {
            return new Response(JSON.stringify({ error: updErr.message }), {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
        } else {
          const { data: perfil } = await adminClient
            .from("profiles")
            .select("email")
            .eq("user_id", userId)
            .maybeSingle();

          const { error: insErr } = await adminClient
            .from("user_access_control")
            .insert({
              user_id: userId,
              user_email: perfil?.email || "",
              allowed_cust_ids: merged,
              must_change_password: false,
            });
          if (insErr) {
            return new Response(JSON.stringify({ error: insErr.message }), {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
        }

        resultados.push({ userId, added, total: merged.length });
      }

      return new Response(JSON.stringify({ success: true, resultados }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "set_paused") {
      const { targetUserId, paused } = body;
      if (!targetUserId || targetUserId === callerId) {
        return new Response(JSON.stringify({ error: "Não é possível pausar o próprio acesso" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error: banErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: paused ? "876000h" : "none",
      } as any);
      if (banErr) {
        return new Response(JSON.stringify({ error: banErr.message }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (paused) {
        const agora = new Date().toISOString();
        await adminClient.from("user_sessions").update({ logout_at: agora, last_seen_at: agora })
          .eq("user_id", targetUserId).is("logout_at", null);
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "list_paused") {
      const ids: string[] = [];
      const agora = Date.now();
      for (let page = 1; page < 50; page++) {
        const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) break;
        for (const u of data.users as any[]) {
          if (u.banned_until && new Date(u.banned_until).getTime() > agora) ids.push(u.id);
        }
        if (data.users.length < 1000) break;
      }
      return new Response(JSON.stringify({ success: true, ids }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {

      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Admin error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
