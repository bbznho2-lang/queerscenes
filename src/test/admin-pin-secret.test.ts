import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinHandler } from "../../supabase/functions/verify-admin-pin/handler";

describe("private administrator PIN verification", () => {
  // Synthetic test fixture, never the configured production secret.
  const fixture = "test-only-private-pin-fixture";
  const identity = { userId: "test-admin", sessionId: "verified-session" };
  let deps: Parameters<typeof createPinHandler>[0];
  const request = (body: object, authenticated = true) => new Request("https://test.invalid", {
    method: "POST", headers: authenticated ? { Authorization: "Bearer test-fixture" } : {},
    body: JSON.stringify(body),
  });
  beforeEach(() => {
    deps = { authenticate: vi.fn().mockResolvedValue(identity), isAdmin: vi.fn().mockResolvedValue(true),
      secret: () => fixture, grant: vi.fn().mockResolvedValue(undefined) };
  });
  it("rejects signed-out callers without granting a session", async () => {
    expect((await createPinHandler(deps, {})(request({ pin: fixture }, false))).status).toBe(401);
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("rejects invalid identities", async () => {
    deps.authenticate = vi.fn().mockResolvedValue(null);
    expect((await createPinHandler(deps, {})(request({ pin: fixture }))).status).toBe(401);
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("rejects non-admins even with the correct PIN", async () => {
    deps.isAdmin = vi.fn().mockResolvedValue(false);
    expect((await createPinHandler(deps, {})(request({ pin: fixture }))).status).toBe(403);
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("rejects a wrong PIN", async () => {
    const response = await createPinHandler(deps, {})(request({ pin: "incorrect" }));
    expect(await response.json()).toEqual({ verified: false });
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("does not fall back to a default when the secret is missing", async () => {
    deps.secret = () => undefined;
    expect((await createPinHandler(deps, {})(request({ pin: fixture }))).status).toBe(503);
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("rejects caller-supplied identities", async () => {
    expect((await createPinHandler(deps, {})(request({ pin: fixture, userId: "victim" }))).status).toBe(400);
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("binds successful grants only to the authenticated session", async () => {
    const response = await createPinHandler(deps, {})(request({ pin: fixture }));
    expect(await response.json()).toEqual({ verified: true });
    expect(deps.grant).toHaveBeenCalledExactlyOnceWith(identity);
  });
  it("accepts an owner-configured PIN without an undocumented minimum", async () => {
    const syntheticPin = "test";
    deps.secret = () => syntheticPin;
    const response = await createPinHandler(deps, {})(request({ pin: syntheticPin }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ verified: true });
    expect(deps.grant).toHaveBeenCalledExactlyOnceWith(identity);
  });
  it("still rejects a different PIN when the configured value is short", async () => {
    deps.secret = () => "test";
    const response = await createPinHandler(deps, {})(request({ pin: "wrong" }));
    expect(await response.json()).toEqual({ verified: false });
    expect(deps.grant).not.toHaveBeenCalled();
  });
  it("never reports success after a failed write or returns internal errors", async () => {
    deps.grant = vi.fn().mockRejectedValue(new Error("private internal details"));
    const response = await createPinHandler(deps, {})(request({ pin: fixture }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Verification unavailable" });
  });
});