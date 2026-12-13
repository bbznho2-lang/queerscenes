type AuthClient = { auth: {
  getClaims: (token: string) => Promise<{ data: { claims?: { sub?: string; session_id?: unknown } } | null; error?: unknown }>;
  getUser: (token: string) => Promise<{ data: { user: { id: string } | null }; error?: unknown }>;
} };

export async function verifyPinCaller(client: AuthClient, token: string) {
  // Header-only clients have no stored session: explicitly validate the supplied token.
  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims?.sub || typeof data.claims.session_id !== "string" || !data.claims.session_id) return null;
  const { data: current, error: userError } = await client.auth.getUser(token);
  if (userError || current.user?.id !== data.claims.sub) return null;
  return { userId: current.user.id, sessionId: data.claims.session_id };
}