import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import RecentUpdatesSection from "./RecentUpdatesSection";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

it("ignores an older public refresh after the latest release order has loaded", async () => {
  let finishOld: ((result: { data: unknown[]; error: null }) => void) | undefined;
  let reads = 0;
  mocks.from.mockImplementation((table: string) => {
    const chain = { select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
      range: vi.fn(() => {
        if (table === "featured_episodes") {
          reads++;
          if (reads === 1) return new Promise(resolve => { finishOld = resolve; });
          return Promise.resolve({ data: [{ id: "new", content_id: "new-title", episode_id: null, position: 0 }], error: null });
        }
        return Promise.resolve({ data: [
          { id: "new-title", title: "Latest release", section: "filmes", is_archived: false },
          { id: "old-title", title: "Old release", section: "filmes", is_archived: false },
        ], error: null });
      }),
    };
    return chain;
  });
  const { rerender } = render(<MemoryRouter><RecentUpdatesSection revision={0} /></MemoryRouter>);
  rerender(<MemoryRouter><RecentUpdatesSection revision={1} /></MemoryRouter>);
  await screen.findByRole("heading", { name: "Latest release" });
  await act(async () => { finishOld?.({ data: [{ id: "old", content_id: "old-title", episode_id: null, position: 0 }], error: null }); });
  expect(screen.getByRole("heading", { name: "Latest release" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Old release" })).not.toBeInTheDocument();
});

it.each(["native", "mouse", "touch"])("saves the new order when an admin uses %s dragging", async (input) => {
  const rows = [
    { id: "one", content_id: "a", episode_id: null, position: 0 },
    { id: "two", content_id: "b", episode_id: null, position: 1 },
  ];
  const saved: { id: string; position: number }[] = [];
  mocks.from.mockImplementation((table: string) => {
    const data = table === "featured_episodes"
      ? rows
      : table === "contents"
        ? [
            { id: "a", title: "First release", banner_url: null, tag: "drama", year: 2026, is_archived: false, section: "filmes" },
            { id: "b", title: "Second release", banner_url: null, tag: "drama", year: 2026, is_archived: false, section: "filmes" },
          ]
        : [];
    let update: { position: number } | undefined;
    let id = "";
    const chain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      eq: vi.fn((key: string, value: string) => { if (key === "id") id = value; return chain; }),
      update: vi.fn((value: { position: number }) => { update = value; return chain; }),
      single: vi.fn(async () => {
        if (update) {
          saved.push({ id, position: update.position });
          const row = rows.find(r => r.id === id);
          if (row) row.position = update.position;
        }
        return { data: { id }, error: null };
      }),
      range: vi.fn(async () => ({ data, error: null })),
    };
    return chain;
  });

  render(<MemoryRouter><RecentUpdatesSection isAdmin revision={0} /></MemoryRouter>);
  const secondRow = (await screen.findByText("Second release")).closest('[draggable="true"]') as HTMLElement;
  const firstRow = screen.getByText("First release").closest('[draggable="true"]') as HTMLElement;

  if (input === "native") {
    fireEvent.dragStart(secondRow);
    fireEvent.dragOver(firstRow);
    fireEvent.dragEnd(secondRow);
  } else {
    Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => firstRow });
    const pointer = (type: string, x: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: 10 });
      Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: input } });
      return event;
    };
    fireEvent(screen.getByRole("button", { name: "Drag Second release to reorder" }), pointer("pointerdown", 10));
    fireEvent(window, pointer("pointermove", 40));
    fireEvent(window, pointer("pointerup", 40));
  }

  await waitFor(() => expect(saved).toEqual([{ id: "two", position: 0 }, { id: "one", position: 1 }]));
  expect(rows.find(row => row.id === "two")?.position).toBe(0);
  expect(rows.find(row => row.id === "one")?.position).toBe(1);
});
