import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Field, Select } from "@video-x/glass-ui";
import {
  emptyFilters,
  resolutions,
  subtitleOptions,
  filmFilterQuery,
  type FilmFilters,
} from "./filmFilters";
import {
  FilterMenu,
  FilterPanel,
  FilterChoices,
  FilterTags,
  favoriteOptions,
  categoryOptions,
} from "./CatalogFilters";

const ratings = [
  { value: "", label: "全部评分" },
  { value: "unrated", label: "未评分" },
  ...[1, 2, 3, 4, 5].map((n) => ({
    value: String(n),
    label: n === 5 ? "5 星" : n + " 星及以上",
  })),
];

const states = [
  {
    key: "favorite",
    label: "收藏状态",
    options: favoriteOptions,
  },
  {
    key: "watched",
    label: "观看状态",
    options: [
      { value: "", label: "全部" },
      { value: "false", label: "未看" },
      { value: "true", label: "已看" },
    ],
  },
  {
    key: "chineseSubtitles",
    label: "中文字幕",
    options: subtitleOptions,
  },
] as const;

type FilterProps = {
  scope: {
    collectionId?: string;
    actorId?: string;
    franchiseId?: string;
    q?: string;
  };
  categories: Schemas["Category"][];
  filters: FilmFilters;
  apply: (filters: FilmFilters) => void;
};

function FilmFilterPanel({
  scope,
  categories,
  filters,
  apply,
  close,
}: FilterProps & { close: () => void }) {
  const [draft, setDraft] = useState(filters);
  const years = useQuery({
    queryKey: ["browse-facts"],
    queryFn: () => unwrap(api.GET("/api/browse/facts")),
    staleTime: 60000,
  });
  const query = {
    ...scope,
    ...filmFilterQuery(draft),
    pageSize: 1,
  };
  const count = useQuery({
    queryKey: ["film-filter-count", query],
    queryFn: async ({ signal }) =>
      (
        await unwrap(
          api.GET("/api/manage/media", { params: { query }, signal }),
        )
      ).total,
    retry: false,
  });
  const fields = [
    {
      key: "year",
      label: "发行年份",
      options: [
        { value: "", label: "全部年份" },
        ...(years.data?.years ?? []).map((year) => ({
          value: String(year),
          label: String(year),
        })),
      ],
    },
    {
      key: "categoryId",
      label: "所属分类",
      options: categoryOptions(categories),
    },
    { key: "rating", label: "我的评分", options: ratings },
    { key: "resolution", label: "分辨率", options: resolutions },
  ] as const;
  return (
    <FilterPanel
      title="筛选影片"
      close={close}
      reset={() => setDraft(emptyFilters)}
      apply={() => apply(draft)}
      submitLabel={
        count.isError ? "应用筛选" : "查看 " + (count.data ?? "…") + " 部影片"
      }
    >
      <div className="work-filter-selects">
        {fields.map(({ key, label, options }) => (
          <Field key={key} label={label} htmlFor={"work-filter-" + key}>
            <Select
              id={"work-filter-" + key}
              label={label}
              variant="simple"
              value={draft[key]}
              options={options}
              onValueChange={(value) => setDraft({ ...draft, [key]: value })}
            />
          </Field>
        ))}
      </div>
      {years.error && (
        <Button variant="link" onClick={() => void years.refetch()}>
          年份读取失败，重试
        </Button>
      )}
      {states.map(({ key, label, options }) => (
        <FilterChoices
          key={key}
          label={label}
          options={options}
          value={draft[key]}
          onChange={(value) => setDraft({ ...draft, [key]: value })}
        />
      ))}
    </FilterPanel>
  );
}

export function FilmFilterMenu(props: FilterProps) {
  return (
    <FilterMenu title="筛选影片" filters={props.filters}>
      {(close) => <FilmFilterPanel {...props} close={close} />}
    </FilterMenu>
  );
}

export function FilterSummary({
  filters,
  apply,
  categories,
}: Pick<FilterProps, "filters" | "apply" | "categories">) {
  const labels = {
    year: filters.year + " 年",
    categoryId:
      categories.find((c) => c.id === filters.categoryId)?.name ?? "所属分类",
    rating: ratings.find((r) => r.value === filters.rating)?.label,
    resolution:
      "分辨率 · " +
      resolutions.find((r) => r.value === filters.resolution)?.label,
    favorite: filters.favorite === "true" ? "已收藏" : "未收藏",
    watched: filters.watched === "true" ? "已看" : "未看",
    chineseSubtitles:
      "中文字幕 · " +
      subtitleOptions.find((o) => o.value === filters.chineseSubtitles)?.label,
  };
  return (
    <FilterTags
      filters={filters}
      apply={apply}
      labels={labels}
      empty={emptyFilters}
    />
  );
}
