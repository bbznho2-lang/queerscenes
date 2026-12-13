import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createPinHandler } from "./handler.ts";

Deno.serve(async (req) => {
  // Per-request clients prevent one caller's authorization from leaking to another.
  let caller: ReturnType<typeof createClient>;
  const handler = createPinHandler({
    authenticate: async (authorization) => {
      caller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await caller.auth.getClaims();
      if (error || !data?.claims?.sub || typeof data.claims.session_id !== "string") return null;
      const { data: current, error: userError } = await caller.auth.getUser();
      if (userError || current.user?.id !== data.claims.sub) return null;
      return { userId: current.user.id, sessionId: data.claims.session_id };
    },
    isAdmin: async ({ userId }) => {
      const { data, error } = await caller.rpc("has_role", { _user_id: userId, _role: "admin" });
      return !error && data === true;
    },
    secret: () => Deno.env.get("ADMIN_PANEL_PIN"),
    grant: async ({ userId, sessionId }) => {
      // Elevated writes happen only after verified identity, role and secret checks.
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await admin.from("admin_pin_sessions").upsert({
        user_id: userId, session_id: sessionId,
        expires_at: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      }, { onConflict: "user_id,session_id" });
      if (error) throw new Error("Unable to authorize session");
    },
  }, corsHeaders);
  return handler(req);
});