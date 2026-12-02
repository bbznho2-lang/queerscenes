import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TitleRequestsAdmin from "./TitleRequestsAdmin";

const mocks = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn(), result: { data: [{ id: "willow" }], error: null as null | { message: string } } }));
const request = { id: "willow", title_name: "Willow", status: "added", admin_reply: "Available now", email: "test@example.com", created_at: "2026-10-18T06:00:15Z" };
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({
    select: () => ({ eq: (...args: unknown[]) => { mocks.eq(...args); return { order: () => ({ limit: async () => ({ data: [request], error: null }) }) }; } }),
    update: (values: unknown) => { mocks.update(values); return { eq: (field: string, id: string) => { mocks.eq(field, id); return { select: async () => mocks.result }; } }; },
  }),
} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.result = { data: [{ id: "willow" }], error: null }; });
describe("wishlist admin queue removal", () => {
  it("hides Willow only from admin without changing its completed status or public reply", async () => {
    render(<TitleRequestsAdmin />);
    await screen.findByText("Willow");
    expect(mocks.eq).toHaveBeenCalledWith("admin_hidden", false);
    fireEvent.click(screen.getByRole("button", { name: "Remove from admin" }));
    await waitFor(() => expect(screen.queryByText("Willow")).not.toBeInTheDocument());
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ admin_hidden: true });
    expect(mocks.eq).toHaveBeenCalledWith("id", "willow");
  });
  it("keeps the request visible when saving removal fails", async () => {
    mocks.result = { data: [], error: { message: "Not authorized" } };
    render(<TitleRequestsAdmin />);
    await screen.findByText("Willow");
    fireEvent.click(screen.getByRole("button", { name: "Remove from admin" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove from admin" })).not.toBeDisabled());
    expect(screen.getByText("Willow")).toBeInTheDocument();
  });
});