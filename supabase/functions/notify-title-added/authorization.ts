type CallerClient = {
  rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

export async function canNotifyTitleRequester(client: CallerClient, callerId: string): Promise<boolean> {
  // Both checks must run with the caller's JWT, never the elevated client.
  const role = await client.rpc("has_role", { _user_id: callerId, _role: "admin" });
  if (role.error || role.data !== true) return false;
  const pin = await client.rpc("admin_pin_verified");
  return !pin.error && pin.data === true;
}

type TitleRequestRecord = {
  user_id: string | null;
  email: string;
};

type RequesterAccount = {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
};

export function verifiedTitleRequestRecipient(
  request: TitleRequestRecord,
  account: RequesterAccount | null,
): string | null {
  if (!request.user_id || !account || account.id !== request.user_id || !account.email_confirmed_at) {
    return null;
  }

  const requestEmail = request.email.trim().toLowerCase();
  const accountEmail = account.email?.trim().toLowerCase();
  if (!requestEmail || !accountEmail || requestEmail !== accountEmail) return null;
  return accountEmail;
}
