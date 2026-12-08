import { describe, expect, it, vi } from "vitest";
import { cleanupAccountMedia, deletionEmail } from "../../supabase/functions/_shared/account-deletion";

function mockClient(shared = false, storageError = false) {
  const existing = new Set(["admin/shared.pdf"]);
  const move = vi.fn(async (oldPath: string, newPath: string) => {
    if (storageError) return { error: new Error("storage failure") };
    existing.delete(oldPath); existing.add(newPath);
    return { error: null };
  });
  const remove = vi.fn(async (paths: string[]) => {
    if (storageError) return { error: new Error("storage failure") };
    paths.forEach(path => existing.delete(path)); return { error: null };
  });
  const update = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }));
  const deleted = vi.fn(async () => ({ error: null }));
  const client = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        or: vi.fn(() => ({ order: vi.fn(() => ({ range: vi.fn(async () => ({ data: [{ id: "message", media_url: "admin/shared.pdf" }], error: null })) })) })),
        eq: vi.fn(() => ({ neq: vi.fn(() => ({ or: vi.fn(() => ({ limit: vi.fn(async () => ({ data: shared ? [{ id: "other" }] : [], error: null })) })) })) })),
      })),
      delete: vi.fn(() => ({ or: deleted })), update,
    })),
    storage: { from: vi.fn(() => ({ move, remove })) },
  };
  return { client, move, remove, update, deleted, existing };
}

describe("account deletion security", () => {
  it("uses the authenticated email rather than an editable profile email", () => {
    const identity = { email: " Owner@Example.com ", profile: { email: "victim@example.com" } };
    expect(deletionEmail(identity)).toBe("owner@example.com");
    expect(deletionEmail({ email: null })).toBeNull();
  });
  it("removes private objects and the deleted account's messages", async () => {
    const m = mockClient();
    await cleanupAccountMedia(m.client, "user-id");
    expect(m.deleted).toHaveBeenCalledWith("sender_id.eq.user-id,recipient_id.eq.user-id");
    expect(m.existing.has("admin/shared.pdf")).toBe(false);
    expect(m.remove).toHaveBeenCalledWith(["admin/shared.pdf"]);
  });
  it("requires confirmed email ownership for the entitlement fallback", () => {
    expect(deletionEmail({ email: "victim@example.com" }, true)).toBeNull();
    expect(deletionEmail({ email: "owner@example.com", email_confirmed_at: "2026-12-08" }, true)).toBe("owner@example.com");
  });
  it("revokes the old shared path but preserves the remaining recipient's file", async () => {
    const m = mockClient(true);
    await cleanupAccountMedia(m.client, "user-id");
    expect(m.existing.has("admin/shared.pdf")).toBe(false);
    expect(m.existing.size).toBe(1);
    expect(m.update).toHaveBeenCalledWith({ media_url: m.move.mock.calls[0][1] });
    expect(m.remove).not.toHaveBeenCalled();
  });
  it("does not report completion when object revocation fails", async () => {
    const m = mockClient(false, true);
    await expect(cleanupAccountMedia(m.client, "user-id")).rejects.toThrow("storage failure");
    expect(m.deleted).not.toHaveBeenCalled();
  });
});