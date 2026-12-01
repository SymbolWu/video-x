// The Ultra catalog is backed by local fixtures.
export const all = "全部";
const base = { category: all, seen: all, favorite: all, year: all, rating: all, gender: all };

export const sortOptions = {
  films: [["added", "添加时间"], ["year", "发行年份"], ["rating", "我的评分"]],
  people: [["count", "作品数量"], ["added", "添加时间"]],
  series: [["count", "作品数量"], ["added", "添加时间"]],
};
export const freshBrowse = (kind) => ({
  ...base,
  gender: kind === "people" ? "女演员" : all,
  sort: sortOptions[kind][0][0],
  direction: "desc",
});
export const clearFilters = (current, kind) => ({
  ...freshBrowse(kind),
  category: current.category,
  sort: current.sort,
  direction: current.direction,
});
export const filterFields = (kind, years) => {
  if (kind === "people") return [
    ["favorite", "收藏状态", ["已收藏", "未收藏", all]],
    ["gender", "演员性别", ["女演员", "男演员", all]],
  ];
  if (kind === "films") return [
    ["seen", "观看状态", [all, "未看", "已看"]],
    ["favorite", "喜欢状态", [all, "已喜欢", "未喜欢"]],
    ["year", "发行年份", [all, ...years]],
    ["rating", "我的评分", [all, "未评分", "1", "2", "3", "4", "5"]],
  ];
  return [];
};

export function selectFilms(films, filters, favorites) {
  const seesEpisodes = filters.favorite === "已喜欢" || filters.seen === "已看";
  return films.filter((film) => {
    if (film.parentId != null && !seesEpisodes) return false;
    if (filters.seen !== all && film.seen !== (filters.seen === "已看")) return false;
    if (filters.favorite !== all && favorites.has(film.id) !== (filters.favorite === "已喜欢")) return false;
    if (filters.year !== all && String(film.year) !== filters.year) return false;
    if (filters.rating === "未评分") return film.rating == null;
    return filters.rating === all || (film.rating != null && film.rating >= Number(filters.rating));
  });
}
export function browseRows(rows, filters) {
  const direction = filters.direction === "asc" ? 1 : -1;
  return rows.filter((item) =>
    (filters.category === all || item.category === filters.category) &&
    (filters.gender === all || item.gender === filters.gender)
  ).sort((left, right) => {
    const a = left[filters.sort], b = right[filters.sort];
    if (a == null || b == null) return Number(a == null) - Number(b == null) || left.id.localeCompare(right.id);
    const result = typeof a === "number" ? a - b : a.localeCompare(b);
    return direction * result || left.id.localeCompare(right.id);
  });
}
