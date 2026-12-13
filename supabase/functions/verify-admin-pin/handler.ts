import { z } from "zod";

type Identity = { userId: string; sessionId: string };
type Dependencies = {
  authenticate: (authorization: string) => Promise<Identity | null>;
  isAdmin: (identity: Identity) => Promise<boolean>;
  secret: () => string | undefined;
  grant: (identity: Identity) => Promise<void>;
};
const input = z.object({ pin: z.string().min(1).max(256) }).strict();

export function createPinHandler(deps: Dependencies, cors: Record<string, string>) {
  return async (req: Request): Promise<Response> => {
    const reply = (status: number, body: object) => new Response(JSON.stringify(body), {
      status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
    try {
      const authorization = req.headers.get("Authorization");
      if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "Unauthorized" });
      const identity = await deps.authenticate(authorization);
      if (!identity?.userId || !identity.sessionId) return reply(401, { error: "Unauthorized" });
      if (!await deps.isAdmin(identity)) return reply(403, { error: "Access denied" });
      const parsed = input.safeParse(await req.json());
      if (!parsed.success) return reply(400, { error: "Invalid request" });
      const secret = deps.secret();
      // The secure form owns PIN configuration. Do not silently reject a saved
      // value using requirements absent from that form; no default is permitted.
      if (!secret) return reply(503, { error: "Verification unavailable" });
      if (parsed.data.pin !== secret) return reply(200, { verified: false });
      await deps.grant(identity);
      return reply(200, { verified: true });
    } catch {
      return reply(503, { error: "Verification unavailable" });
    }
  };
}