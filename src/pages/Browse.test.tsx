import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Browse from "./Browse";

const mocks = vi.hoisted(() => ({ isAdmin: true }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAdmin: mocks.isAdmin, signOut: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const data = table === "contents" ? [
    { id: "archived", title: "Friendly Rivalry", section: "series", type: "serie", year: 2026, is_archived: true, banner_url: "/old.svg" },
    { id: "active", title: "Tip Toe", section: "series", type: "serie", year: 2026, is_archived: false, banner_url: "/active.svg" },
  ] : [];
  const query: any = { select: () => query, eq: () => query, order: () => query, then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) };
  return query;
} } }));
vi.mock("@/lib/top-content", async (original) => ({ ...await original<typeof import("@/lib/top-content")>(), fetchTopContentRanking: async () => [{ content_id: "archived" }, { content_id: "active" }] }));
vi.mock("@/components/ProfileDialog", () => ({ default: () => null }));
vi.mock("@/components/SupportDialog", () => ({ default: () => null }));
vi.mock("@/components/MessagesPopover", () => ({ default: () => null }));
vi.mock("@/components/EditContentDialog", () => ({ default: () => null }));
vi.mock("@/components/AddExistingContentDialog", () => ({ default: () => null }));
vi.mock("@/components/TitlesTicker", () => ({ default: () => null }));
vi.mock("@/components/SiteNoteBanner", () => ({ default: () => null }));
vi.mock("@/components/RecentUpdatesSection", () => ({ default: () => null }));
vi.mock("@/components/ContinueWatchingSection", () => ({ default: () => null }));

describe("Browse archived titles", () => {
  it.each([true, false])("hides archived titles from shelves, banners and search with admin=%s", async (isAdmin) => {
    mocks.isAdmin = isAdmin;
    render(<MemoryRouter><Browse /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Tip Toe", level: 1 });
    expect(screen.queryByRole("img", { name: "Friendly Rivalry" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Friendly Rivalry" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open search" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search titles" }), { target: { value: "Friendly Rivalry" } });
    const results = within(screen.getByRole("region", { name: "Search results" }));
    expect(results.getByRole("status")).toHaveTextContent("No results found.");
    fireEvent.change(screen.getByRole("textbox", { name: "Search titles" }), { target: { value: "Tip Toe" } });
    expect(results.getByRole("button", { name: "Watch Tip Toe" })).toBeInTheDocument();
  });
});