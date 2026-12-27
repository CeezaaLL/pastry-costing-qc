// Edge Function "staff": lets app admins list, invite and remove staff accounts.
// The service-role key never leaves Supabase; the browser only sends the signed-in user's token.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: me, error: meErr } = await admin.auth.getUser(token);
    if (meErr || !me?.user) return json({ error: "Not signed in" }, 401);
    const { data: row } = await admin.from("staff_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    if (!row) return json({ error: "Admins only" }, 403);

    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === "list") {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) throw error;
      const { data: admins } = await admin.from("staff_admins").select("user_id");
      const adminIds = new Set((admins || []).map((a) => a.user_id));
      return json({
        users: data.users.map((u) => ({
          id: u.id, email: u.email, created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at, invited: !u.last_sign_in_at,
          admin: adminIds.has(u.id), me: u.id === me.user.id,
        })),
      });
    }

    if (action === "invite") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Invalid email" }, 400);
      const redirectTo = typeof body.redirectTo === "string" && body.redirectTo.startsWith("https://") ? body.redirectTo : undefined;
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, redirectTo ? { redirectTo } : {});
      if (error) return json({ error: error.message }, 400);
      if (body.admin && data.user) await admin.from("staff_admins").upsert({ user_id: data.user.id });
      return json({ ok: true });
    }

    if (action === "setAdmin") {
      const id = String(body.userId || "");
      if (id === me.user.id) return json({ error: "You cannot change your own admin role" }, 400);
      if (body.admin) await admin.from("staff_admins").upsert({ user_id: id });
      else await admin.from("staff_admins").delete().eq("user_id", id);
      return json({ ok: true });
    }

    if (action === "remove") {
      const id = String(body.userId || "");
      if (id === me.user.id) return json({ error: "You cannot remove yourself" }, 400);
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
