type CallerClient = {
  rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

export async function canDeleteOtherAccounts(client: CallerClient, callerId: string): Promise<boolean> {
  // These requests must use the caller's token, never the elevated client.
  const role = await client.rpc("has_role", { _user_id: callerId, _role: "admin" });
  if (role.error || role.data !== true) return false;
  const pin = await client.rpc("admin_pin_verified");
  return !pin.error && pin.data === true;
}