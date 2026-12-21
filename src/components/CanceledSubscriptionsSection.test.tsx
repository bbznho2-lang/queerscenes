import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
import CanceledSubscriptionsSection from "./CanceledSubscriptionsSection";

describe("manual cancellation revocation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockImplementation((table: string) => {
      if (table === "profiles") return { select: () => ({ ilike: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
      if (table === "canceled_subscriptions") return {
        select: () => ({ order: async () => ({ data: [], error: null }) }),
        insert: async () => ({ error: null }),
      };
      throw new Error(`Unexpected direct write to ${table}`);
    });
  });

  it("does not claim success when PIN-verified revocation is rejected", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("Not authorized") });
    render(<CanceledSubscriptionsSection />);
    fireEvent.change(screen.getByPlaceholderText("user@email.com"), { target: { value: "member@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Log cancellation" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Not authorized"));
    expect(mocks.rpc).toHaveBeenCalledWith("admin_revoke_supporter_by_email", { _email: "member@example.com" });
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("keeps log-only cancellation separate from access removal", async () => {
    render(<CanceledSubscriptionsSection />);
    fireEvent.change(screen.getByPlaceholderText("user@email.com"), { target: { value: "member@example.com" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Also revoke supporter access for this email" }));
    fireEvent.click(screen.getByRole("button", { name: "Log cancellation" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Cancellation logged"));
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});