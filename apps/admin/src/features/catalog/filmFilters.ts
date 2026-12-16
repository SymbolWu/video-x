export const resolutions = [
  { value: "", label: "全部分辨率" },
  { value: "2160p", label: "4K / 2160p" },
  { value: "1080p", label: "1080p" },
  { value: "720p", label: "720p" },
  { value: "576p", label: "576p" },
  { value: "480p", label: "480p" },
  { value: "below360p", label: "低于 360p" },
  { value: "unknown", label: "未知" },
] as const;

export const subtitleOptions = [
  { value: "", label: "全部" },
  { value: "supported", label: "支持" },
  { value: "unsupported", label: "不支持" },
  { value: "unknown", label: "未标注" },
] as const;

export type FilmFilters = {
  resolution: (typeof resolutions)[number]["value"];
  chineseSubtitles: (typeof subtitleOptions)[number]["value"];
  categoryId: string;
  year: string;
  rating: string;
  favorite: string;
  watched: string;
};

export const emptyFilters: FilmFilters = {
  categoryId: "",
  year: "",
  resolution: "",
  rating: "",
  favorite: "",
  watched: "",
  chineseSubtitles: "",
};

export function filmFilterQuery(filters: FilmFilters) {
  const {
    year,
    categoryId,
    rating,
    favorite,
    watched,
    resolution,
    chineseSubtitles,
  } = filters;
  return {
    year: year ? Number(year) : undefined,
    categoryId: categoryId || undefined,
    ratingMin: rating && rating !== "unrated" ? Number(rating) : undefined,
    unrated: rating === "unrated" || undefined,
    favorite: favorite === "" ? undefined : favorite === "true",
    watched: watched === "" ? undefined : watched === "true",
    resolution: resolution || undefined,
    chineseSubtitles: chineseSubtitles || undefined,
  };
}
