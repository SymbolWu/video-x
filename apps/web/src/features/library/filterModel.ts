import type { LibraryEntity } from "./libraryModel";

export const seenLabels = {
  all: "全部",
  unwatched: "未看",
  watched: "已看",
} as const;

export const genderLabels = {
  all: "全部",
  female: "女演员",
  male: "男演员",
} as const;

export const favoriteLabels = {
  film: { all: "全部", favorite: "已喜欢", notFavorite: "未喜欢" },
  actor: { all: "全部", favorite: "已收藏", notFavorite: "未收藏" },
} as const;

export const sortLabels = {
  createdAt: "添加时间",
  year: "发行年份",
  rating: "我的评分",
  count: "作品数量",
  name: "名称",
} as const;

export type Filters = {
  category: string;
  seen: keyof typeof seenLabels;
  gender: keyof typeof genderLabels;
  favorite: keyof typeof favoriteLabels.film;
  year: string;
  shape: "all" | "episodes";
  rating: "all" | "unrated" | "1" | "2" | "3" | "4" | "5";
  sort: keyof typeof sortLabels;
  direction: "asc" | "desc";
};
export const defaults: Filters = {
  category: "all",
  seen: "all",
  gender: "all",
  favorite: "all",
  year: "all",
  shape: "all",
  rating: "all",
  sort: "createdAt",
  direction: "desc",
};

export const defaultFilters = (entity: LibraryEntity): Filters => ({
  ...defaults,
  gender: entity === "actor" ? "female" : defaults.gender,
  sort: entity === "film" ? defaults.sort : "count",
});

export function ratingLabel(rating: Filters["rating"]) {
  if (rating === "all") return "全部";
  return rating === "unrated" ? "未评分" : `${rating} 星及以上`;
}

export function appliedFilters(entity: LibraryEntity, filters: Filters) {
  const labels = {
    shape: "仅分集",
    year: filters.year,
    seen: seenLabels[filters.seen],
    gender: genderLabels[filters.gender],
    favorite:
      favoriteLabels[entity === "actor" ? "actor" : "film"][filters.favorite],
    rating: ratingLabel(filters.rating),
  };
  return (Object.keys(labels) as (keyof typeof labels)[])
    .filter((key) => filters[key] !== "all")
    .map((key) => ({ key, label: labels[key] }));
}
