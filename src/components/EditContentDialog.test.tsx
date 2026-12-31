import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EditContentDialog from "./EditContentDialog";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), success: vi.fn(), error: vi.fn(), single: vi.fn(), update: vi.fn(), insert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { ...mocks, rpc: (...args: unknown[]) => {
  const request = mocks.rpc(...args);
  const builder = Object.assign(request, {
    order: () => builder,
    range: async (from: number, to: number) => {
      const result = await request;
      return { ...result, data: result.data?.slice(from, to + 1) ?? null };
    },
  });
  return builder;
} } }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
const oldUrl = "https://example.com/old-video";
const newUrl = "https://example.com/new-video";
const content = { id: "title-1", title: "Series test", year: 2026, tag: "Drama", type: "serie", section: "series", position: 1, is_premium: true, banner_url: null, player_url: oldUrl };
const episode = { id: "ep-1", content_id: content.id, title: "Episode 1", season: 1, episode_number: 1, player_url: oldUrl, is_premium: true, links: [{ title: "Watch", type: "embed", url: oldUrl }] };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockImplementation((name: string) => Promise.resolve({ data: name === "admin_get_episodes" ? [episode] : [{ ...content, links: episode.links }], error: null }));
  mocks.single.mockResolvedValue({ data: { id: "saved" }, error: null });
  const chain = { eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: mocks.single };
  mocks.update.mockReturnValue(chain);
  mocks.insert.mockReturnValue(chain);
  mocks.from.mockReturnValue({ update: mocks.update, insert: mocks.insert });
});

describe("video link editing", () => {
  it.each([null, content])("saves without the retired research editor or metadata requests (%j)", async item => {
    const onSaved = vi.fn();
    render(<EditContentDialog open content={item} onOpenChange={vi.fn()} onSaved={onSaved} />);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save$/ })).toBeEnabled());
    expect(screen.queryByRole("region", { name: "Cadastro inteligente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Buscar ator|Buscar dados do título|Sugerir gêneros|Add actor/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(mocks.rpc.mock.calls.map(([name]) => name)).toEqual(item ? ["admin_get_contents_v2", "admin_get_episodes"] : []);
    expect(mocks.from.mock.calls.map(([name]) => name)).toEqual(["contents"]);
    expect(mocks.update.mock.calls.concat(mocks.insert.mock.calls)[0][0]).not.toHaveProperty("cast_members");
  });

  it.each(["anime", "animation"])("creates a new %s in Animation & Anime", async type => {
    const onSaved = vi.fn();
    render(<EditContentDialog open content={null} defaults={{ section: "animation-anime", type }} onOpenChange={vi.fn()} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ type, section: "animation-anime" }));
    expect(mocks.success).toHaveBeenCalledWith("Saved successfully!");
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it("saves only the edited chapter in a long series", async () => {
    const manyEpisodes = Array.from({ length: 150 }, (_, index) => ({ ...episode, id: `ep-${index}`, title: `Episode ${index + 1}`, episode_number: index + 1, links: [{ title: "Watch", type: "embed", url: `${oldUrl}/${index}` }] }));
    mocks.rpc.mockImplementation((name: string) => Promise.resolve({ data: name === "admin_get_episodes" ? manyEpisodes : [{ ...content, links: [] }], error: null }));
    render(<EditContentDialog open content={content} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.change(await screen.findByDisplayValue(`${oldUrl}/75`), { target: { value: newUrl } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenLastCalledWith(expect.objectContaining({ player_url: newUrl }));
  }, 15_000);

  it("keeps unsaved links when the same title refreshes in the parent", async () => {
    const props = { open: true, content, onOpenChange: vi.fn(), onSaved: vi.fn() };
    const { rerender } = render(<EditContentDialog {...props} />);
    fireEvent.change(await screen.findByDisplayValue(oldUrl), { target: { value: newUrl } });
    rerender(<EditContentDialog {...props} content={{ ...content }} />);
    expect(screen.getByDisplayValue(newUrl)).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });

  it("saves the new episode URL in both link fields", async () => {
    render(<EditContentDialog open content={content} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    const input = await screen.findByDisplayValue(oldUrl);
    fireEvent.change(input, { target: { value: newUrl } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenLastCalledWith(expect.objectContaining({ player_url: newUrl, links: [{ title: "Watch", type: "embed", url: newUrl }] }));
  });

  it("does not report success or close when an episode update fails", async () => {
    mocks.single.mockResolvedValueOnce({ data: { id: content.id }, error: null }).mockResolvedValueOnce({ data: null, error: { message: "Episode save denied" } });
    const onSaved = vi.fn();
    const close = vi.fn();
    render(<EditContentDialog open content={content} onOpenChange={close} onSaved={onSaved} />);
    fireEvent.change(await screen.findByDisplayValue(oldUrl), { target: { value: newUrl } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Episode save denied"));
    expect(mocks.success).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue(newUrl)).toBeInTheDocument();
  });

  it("clears the legacy movie URL when the last link is removed", async () => {
    render(<EditContentDialog open content={{ ...content, type: "filme" }} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    const input = await screen.findByDisplayValue(oldUrl);
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ player_url: null, links: [] }));
  });

  it.each(["serie", "novela", "anime", "animation", "reality"])("clears a removed episode link for %s", async type => {
    render(<EditContentDialog open content={{ ...content, type }} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.change(await screen.findByDisplayValue(oldUrl), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenLastCalledWith(expect.objectContaining({ player_url: null, links: [] }));
  });

  it("blocks saving while episode links are still loading", async () => {
    mocks.rpc.mockReturnValue(new Promise(() => {}));
    render(<EditContentDialog open content={content} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Loading..." })).toBeDisabled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("loads fresh movie links instead of the stale catalog URL", async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve({ data: name === "admin_get_episodes" ? [] : [{ ...content, player_url: newUrl, links: [] }], error: null }));
    render(<EditContentDialog open content={{ ...content, type: "filme" }} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    await screen.findByDisplayValue(newUrl);
    expect(screen.queryByDisplayValue(oldUrl)).not.toBeInTheDocument();
  });
});