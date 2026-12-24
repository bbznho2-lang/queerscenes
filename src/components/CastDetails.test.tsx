import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import CastDetails from "./CastDetails";
const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/title-metadata", async () => ({ ...await vi.importActual("@/lib/title-metadata"), loadTitleMetadata: load }));
beforeEach(() => vi.clearAllMocks());
function show(legacyCast: unknown = []) {
  return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><CastDetails titleId="title" legacyCast={legacyCast} /></QueryClientProvider>);
}
it("shows reviewed actors and photos even when the old cast is empty", async () => {
  load.mockResolvedValue({cast:[{nome:"Alan Cumming",foto_url:"https://example.invalid/alan.jpg",foto_autor:"Author",foto_licenca:"CC BY-SA 2.0",personagem:"Leo"}]});
  show();
  expect(await screen.findByRole("img",{name:"Alan Cumming"})).toHaveAttribute("src","https://example.invalid/alan.jpg");
  expect(screen.getByText("Leo")).toBeInTheDocument();
  expect(screen.getByText("Author · CC BY-SA 2.0")).toBeInTheDocument();
});
it("keeps old titles' cast and photos when no reviewed cast exists", async () => {
  load.mockResolvedValue({cast:[]});
  // The loader supplies the legacy fallback in its successful result.
  const { legacyCastDraft } = await import("@/lib/title-metadata");
  const legacy=[{name:"Legacy actor",photo_url:"https://example.invalid/legacy.jpg"}];
  load.mockResolvedValue({cast:legacyCastDraft(legacy)});
  show(legacy);
  expect(await screen.findByRole("img",{name:"Legacy actor"})).toHaveAttribute("src","https://example.invalid/legacy.jpg");
});
it("uses a neutral silhouette for missing or failed photos", async () => {
  load.mockResolvedValue({cast:[{nome:"No photo"},{nome:"Broken photo",foto_url:"https://example.invalid/broken.jpg"}]});
  show();
  fireEvent.error(await screen.findByRole("img",{name:"Broken photo"}));
  expect(screen.getByLabelText("No photo for Broken photo")).toBeInTheDocument();
  expect(screen.getByLabelText("No photo for No photo")).toBeInTheDocument();
});
it("does not expose private uploads as public photos", async () => {
  load.mockResolvedValue({cast:[{nome:"Private actor",foto_url:"https://example.invalid/private.jpg",foto_fonte:"upload:actor-photos/private.jpg"}]});
  show();
  expect(await screen.findByLabelText("No photo for Private actor")).toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
it("shows read failures and retains legacy cast instead of silently hiding it", async () => {
  load.mockRejectedValue(new Error("Unavailable"));
  show([{name:"Saved actor"}]);
  expect(await screen.findByRole("button",{name:"Retry cast"})).toBeInTheDocument();
  expect(screen.getByText("Saved actor")).toBeInTheDocument();
});