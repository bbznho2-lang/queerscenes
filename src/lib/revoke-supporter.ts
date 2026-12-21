import { supabase } from "@/integrations/supabase/client";

// Manual revocation is account-wide, unlike Stripe's subscription-scoped events.
export async function revokeSupporterByEmail(email: string) {
  const { data, error } = await supabase.rpc("admin_revoke_supporter_by_email", {
    _email: email.trim().toLowerCase(),
  });
  if (error) throw error;
  if (!data || typeof data !== "object" || Array.isArray(data) || data.revoked !== true) {
    throw new Error("Supporter access could not be revoked. Please retry.");
  }
}