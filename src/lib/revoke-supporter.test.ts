import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
import { revokeSupporterByEmail } from "./revoke-supporter";

describe("verified manual supporter revocation", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("sends a literal normalized email to the atomic server operation", async () => {
    mocks.rpc.mockResolvedValue({ data: { revoked: true }, error: null });
    await revokeSupporterByEmail(" A_%@Example.com ");
    expect(mocks.rpc).toHaveBeenCalledWith("admin_revoke_supporter_by_email", { _email: "a_%@example.com" });
  });

  it("rejects expired PIN authorization instead of reporting success", async () => {
    const error = new Error("Not authorized");
    mocks.rpc.mockResolvedValue({ data: null, error });
    await expect(revokeSupporterByEmail("member@example.com")).rejects.toBe(error);
  });

  it("requires explicit server confirmation of revocation", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    await expect(revokeSupporterByEmail("member@example.com")).rejects.toThrow("could not be revoked");
  });
});