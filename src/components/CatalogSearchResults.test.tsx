import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CatalogSearchResults from "./CatalogSearchResults";

const title = { id: "saved-title", title: "Tip Toe", year: 2026, tag: "Series", banner_url: "/saved-banner.jpg" };

describe("catalog search selection", () => {
  it("opens the exact saved title selected from its banner card", () => {
    const onSelect = vi.fn();
    render(<CatalogSearchResults items={[title]} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Watch Tip Toe" }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("saved-title");
  });
  it("keeps titles without banners selectable", () => {
    const onSelect = vi.fn();
    render(<CatalogSearchResults items={[{ ...title, banner_url: null }]} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Watch Tip Toe" }));
    expect(onSelect).toHaveBeenCalledWith("saved-title");
  });
  it("does not offer navigation when no titles match", () => {
    const onSelect = vi.fn();
    render(<CatalogSearchResults items={[]} onSelect={onSelect} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });
});