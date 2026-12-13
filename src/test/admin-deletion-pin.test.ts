import { describe, expect, it, vi } from "vitest";
import { canDeleteOtherAccounts } from "../../supabase/functions/delete-user/authorization";

describe("account deletion requires a current administrator PIN", () => {
  it.each(["expired", "revoked", "not verified", "different token session"])("rejects %s PIN sessions", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: false, error: null });
    expect(await canDeleteOtherAccounts({ rpc }, "authenticated-admin")).toBe(false);
    expect(rpc.mock.calls).toEqual([
      ["has_role", { _user_id: "authenticated-admin", _role: "admin" }], ["admin_pin_verified"],
    ]);
  });
  it("allows only a verified administrator with an active PIN session", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    expect(await canDeleteOtherAccounts({ rpc }, "authenticated-admin")).toBe(true);
  });
  it("rejects non-administrators before checking the PIN", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    expect(await canDeleteOtherAccounts({ rpc }, "ordinary-user")).toBe(false);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("denies deletion if either authorization lookup fails", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: { message: "failure" } });
    expect(await canDeleteOtherAccounts({ rpc }, "authenticated-admin")).toBe(false);
    rpc.mockReset().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: true, error: { message: "failure" } });
    expect(await canDeleteOtherAccounts({ rpc }, "authenticated-admin")).toBe(false);
  });
});