import { describe, expect, it, vi } from "vitest";
import { canNotifyTitleRequester, verifiedTitleRequestRecipient } from "../../supabase/functions/notify-title-added/authorization";

describe("title notification authorization", () => {
  it("rejects administrators without a current PIN session", async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: false, error: null });
    expect(await canNotifyTitleRequester({ rpc }, "admin-user")).toBe(false);
    expect(rpc.mock.calls).toEqual([
      ["has_role", { _user_id: "admin-user", _role: "admin" }],
      ["admin_pin_verified"],
    ]);
  });

  it("allows only a verified administrator with a current PIN session", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    expect(await canNotifyTitleRequester({ rpc }, "admin-user")).toBe(true);
  });

  it("rejects non-administrators before checking the PIN", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    expect(await canNotifyTitleRequester({ rpc }, "ordinary-user")).toBe(false);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("denies notification when either authorization lookup fails", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: { message: "failure" } });
    expect(await canNotifyTitleRequester({ rpc }, "admin-user")).toBe(false);
    rpc.mockReset()
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: { message: "failure" } });
    expect(await canNotifyTitleRequester({ rpc }, "admin-user")).toBe(false);
  });
});

describe("verified title notification recipient", () => {
  const request = { user_id: "requester-1", email: "Reader@Example.com" };
  const account = { id: "requester-1", email: "reader@example.com", email_confirmed_at: "2026-01-01T00:00:00Z" };

  it("allows a confirmed account email linked to the request", () => {
    expect(verifiedTitleRequestRecipient(request, account)).toBe("reader@example.com");
  });

  it.each([
    ["an anonymous request", { ...request, user_id: null }, account],
    ["another account", request, { ...account, id: "another-user" }],
    ["an unconfirmed account", request, { ...account, email_confirmed_at: null }],
    ["a different email", request, { ...account, email: "other@example.com" }],
    ["a missing account", request, null],
  ])("rejects %s", (_name, requestRecord, userAccount) => {
    expect(verifiedTitleRequestRecipient(requestRecord, userAccount)).toBeNull();
  });
});
