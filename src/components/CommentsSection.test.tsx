import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CommentsSection from "./CommentsSection";
import TitleCommentsPreview from "./TitleCommentsPreview";

const mocks = vi.hoisted(() => ({ access: false, rows: [] as any[], insert: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "viewer" }, isAdmin: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: vi.fn((name: string) => Promise.resolve({ data: name === "current_user_can_play_premium" ? mocks.access : [], error: null })),
  from: vi.fn((table: string) => {
    const result = { data: table === "content_comments" ? mocks.rows : null, error: null, count: mocks.rows.length };
    const chain: any = { then: (ok: any) => Promise.resolve(result).then(ok), insert: mocks.insert };
    for (const method of ["select", "eq", "in", "is", "order", "limit", "maybeSingle"]) chain[method] = () => chain;
    return chain;
  }),
} }));

afterEach(cleanup);
beforeEach(() => {
  mocks.access = false;
  mocks.insert.mockReset();
  mocks.rows = [
    { id: "verified", user_id: "a", author_name: "Verified author", body: "A", created_at: new Date().toISOString(), parent_id: null, supporter_verified: true },
    { id: "legacy", user_id: "b", author_name: "Unverified author", body: "B", created_at: new Date().toISOString(), parent_id: null, supporter_verified: false },
  ];
});

describe("comment permissions and verified badges", () => {
  it("does not offer comment or reply submission without active access", async () => {
    render(<CommentsSection contentId="title" />);
    await screen.findByText("Verified author");
    expect(screen.queryByRole("button", { name: /^Post$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Reply$/ })).not.toBeInTheDocument();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("allows an active supporter to compose comments and replies", async () => {
    mocks.access = true;
    render(<CommentsSection contentId="title" />);
    expect(await screen.findByRole("button", { name: /^Post$/ })).toBeEnabled();
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Reply$/ })).toHaveLength(2));
  });
  it.each([CommentsSection, TitleCommentsPreview])("only displays the posting-time verified badge on each comment surface", async Component => {
    render(<Component contentId="title" />);
    await screen.findByText("Unverified author");
    expect(screen.getAllByText("SUPPORTER", { exact: true })).toHaveLength(1);
  });
});