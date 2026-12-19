export type AnimationCategoryFilter = "all" | "anime" | "animation";

type AnimationCategoryItem = {
  type: string;
};

export const getAvailableAnimationFilters = (
  items: AnimationCategoryItem[],
): AnimationCategoryFilter[] => {
  if (items.length === 0) return [];

  return [
    "all",
    ...(items.some((item) => item.type === "anime") ? ["anime" as const] : []),
    ...(items.some((item) => item.type === "animation") ? ["animation" as const] : []),
  ];
};

export const filterAnimationCategory = <T extends AnimationCategoryItem>(
  items: T[],
  filter: AnimationCategoryFilter,
): T[] => filter === "all" ? items : items.filter((item) => item.type === filter);
