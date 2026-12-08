import { describe, expect, it, vi } from "vitest";
import { loadAdminProfiles } from "./admin-users";

function clientFor(rows: any[], failFrom?: number) {
  const query: any = {
    select: vi.fn(() => query),
    order: vi.fn(() => query),
    range: vi.fn(async (from: number, to: number) => from === failFrom
      ? { data: null, error: { message: "Request failed" } }
      : { data: rows.slice(from, Math.min(to + 1, from + 500)), error: null }),
  };
  return { from: vi.fn(() => query), query };
}

describe("admin supporter loading", () => {
  it("counts all 87 active profiles instead of only the first 15", async () => {
    const rows = Array.from({ length: 18141 }, (_, id) => ({
      id,
      is_premium: id < 15 || (id >= 1000 && id < 1072),
    }));
    const client = clientFor(rows);
    const result = await loadAdminProfiles<{ is_premium: boolean }>(client);
    expect(result).toHaveLength(18141);
    expect(result.filter(p => p.is_premium)).toHaveLength(87);
    expect(client.query.order).toHaveBeenCalledWith("id", { ascending: true });
  });

  it("rejects a failed later page rather than replacing the list with 15 supporters", async () => {
    const client = clientFor(Array.from({ length: 1500 }, (_, id) => ({ id })), 1000);
    await expect(loadAdminProfiles(client)).rejects.toThrow("Request failed");
  });
});