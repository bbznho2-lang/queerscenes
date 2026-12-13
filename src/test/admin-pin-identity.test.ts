import { describe, expect, it, vi } from "vitest";
import { verifyPinCaller } from "../../supabase/functions/verify-admin-pin/identity";

describe("PIN caller token validation", () => {
  it("validates the provided bearer token even without a stored client session", async () => {
    const token = "synthetic-test-token";
    const client = { auth: {
      getClaims: vi.fn(async (supplied?: string) => ({ data: supplied === token ? { claims: { sub: "admin-fixture", session_id: "session-fixture" } } : null })),
      getUser: vi.fn(async (supplied?: string) => ({ data: { user: supplied === token ? { id: "admin-fixture" } : null } })),
    } };
    expect(await verifyPinCaller(client, token)).toEqual({ userId: "admin-fixture", sessionId: "session-fixture" });
    expect(client.auth.getClaims).toHaveBeenCalledWith(token);
    expect(client.auth.getUser).toHaveBeenCalledWith(token);
  });
  it("rejects invalid token claims", async () => {
    const client = { auth: {
      getClaims: vi.fn().mockResolvedValue({ data: null, error: new Error("invalid token") }),
      getUser: vi.fn(),
    } };
    expect(await verifyPinCaller(client, "synthetic-invalid-token")).toBeNull();
    expect(client.auth.getUser).not.toHaveBeenCalled();
  });
  it("rejects sessionless tokens", async () => {
    const client = { auth: {
      getClaims: vi.fn().mockResolvedValue({ data: { claims: { sub: "admin-fixture" } } }),
      getUser: vi.fn(),
    } };
    expect(await verifyPinCaller(client, "synthetic-test-token")).toBeNull();
    expect(client.auth.getUser).not.toHaveBeenCalled();
  });
  it("rejects revoked accounts or mismatched identities", async () => {
    const client = { auth: {
      getClaims: vi.fn().mockResolvedValue({ data: { claims: { sub: "admin-fixture", session_id: "session-fixture" } } }),
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: "different-account" } } }),
    } };
    expect(await verifyPinCaller(client, "synthetic-test-token")).toBeNull();
    client.auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error("revoked") });
    expect(await verifyPinCaller(client, "synthetic-test-token")).toBeNull();
  });
});