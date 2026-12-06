import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return json({ error: "Configuração segura do servidor incompleta." }, 500);

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sessão não encontrada." }, 401);

  const authClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Sessão inválida." }, 401);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  let body: { organizationId?: string; fullName?: string; email?: string; modality?: string };
  try { body = await req.json(); } catch { return json({ error: "Dados inválidos." }, 400); }
  const organizationId = body.organizationId?.trim();
  const fullName = body.fullName?.trim();
  const email = body.email?.trim().toLowerCase();
  const modality = body.modality;
  if (!organizationId || !fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["pilates", "musculacao"].includes(modality || "")) {
    return json({ error: "Informe nome, e-mail e modalidade válidos." }, 400);
  }

  const { data: membership, error: membershipError } = await admin.from("organization_memberships")
    .select("role,status").eq("organization_id", organizationId).eq("user_id", authData.user.id).eq("status", "active").maybeSingle();
  if (membershipError || !membership || !["owner", "admin"].includes(membership.role)) return json({ error: "Somente o proprietário ou administrador pode convidar professores." }, 403);

  const { data: existingModality } = await admin.from("professor_settings").select("id")
    .eq("organization_id", organizationId).eq("modality", modality).eq("active", true).maybeSingle();
  if (existingModality) return json({ error: "Já existe um professor ativo cadastrado para esta modalidade." }, 409);

  const { data: existingProfile } = await admin.from("profiles").select("user_id").ilike("user_id", "00000000-0000-0000-0000-000000000000").maybeSingle();
  void existingProfile;
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, organization_id: organizationId, role: "professor", modality },
    redirectTo: "https://fabriciogerolinjr-lang.github.io/ct-gestao/",
  });
  if (inviteError || !invited.user) return json({ error: inviteError?.message || "Não foi possível enviar o convite." }, 400);

  const userId = invited.user.id;
  const profile = await admin.from("profiles").upsert({ user_id: userId, full_name: fullName }, { onConflict: "user_id" });
  if (profile.error) {
    await admin.auth.admin.deleteUser(userId);
    return json({ error: "O convite não pôde ser finalizado no perfil. Nenhuma conta foi mantida." }, 500);
  }
  const member = await admin.from("organization_memberships").insert({ organization_id: organizationId, user_id: userId, role: "professor", status: "active" });
  if (member.error) {
    await admin.auth.admin.deleteUser(userId);
    return json({ error: "O convite não pôde ser associado à organização." }, 500);
  }
  const professor = await admin.from("professor_settings").insert({ organization_id: organizationId, professor_user_id: userId, modality, active: true });
  if (professor.error) {
    await admin.from("organization_memberships").delete().eq("organization_id", organizationId).eq("user_id", userId);
    await admin.auth.admin.deleteUser(userId);
    return json({ error: "O convite não pôde ser associado à modalidade." }, 500);
  }

  return json({ ok: true, message: "Convite enviado. O professor deverá abrir o e-mail e criar a própria senha." }, 200);
});

function json(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
