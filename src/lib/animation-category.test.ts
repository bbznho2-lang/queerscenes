import { describe, expect, it } from "vitest";
import { filterAnimationCategory, getAvailableAnimationFilters } from "./animation-category";

const anime = { id: "anime-1", type: "anime" };
const animation = { id: "animation-1", type: "animation" };

describe("Animation & Anime filters", () => {
  it("shows no filters while the category has no titles", () => {
    expect(getAvailableAnimationFilters([])).toEqual([]);
  });

  it("shows All and Anime only when anime is the only populated type", () => {
    expect(getAvailableAnimationFilters([anime])).toEqual(["all", "anime"]);
  });

  it("shows All and Animation only when animation is the only populated type", () => {
    expect(getAvailableAnimationFilters([animation])).toEqual(["all", "animation"]);
  });

  it("shows every filter when both types have titles", () => {
    expect(getAvailableAnimationFilters([anime, animation])).toEqual(["all", "anime", "animation"]);
  });

  it("keeps every title in All and only matching titles in a type filter", () => {
    const items = [anime, animation];
    expect(filterAnimationCategory(items, "all")).toEqual(items);
    expect(filterAnimationCategory(items, "anime")).toEqual([anime]);
    expect(filterAnimationCategory(items, "animation")).toEqual([animation]);
  });
});
