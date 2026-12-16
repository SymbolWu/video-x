import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Field, Select } from "@video-x/glass-ui";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  FilterMenu,
  FilterPanel,
  FilterChoices,
  FilterTags,
  favoriteOptions,
  categoryOptions,
} from "./CatalogFilters";

const genders = [
  { value: "", label: "全部" },
  { value: "female", label: "女" },
  { value: "male", label: "男" },
  { value: "other", label: "其他" },
  { value: "unknown", label: "未填写" },
] as const;

export type ActorFilters = {
  categoryId: string;
  favorite: (typeof favoriteOptions)[number]["value"];
  gender: (typeof genders)[number]["value"];
};
export const emptyActorFilters: ActorFilters = {
  categoryId: "",
  favorite: "",
  gender: "",
};

export function actorFilterQuery({
  categoryId,
  gender,
  favorite,
}: ActorFilters) {
  return {
    categoryId: categoryId || undefined,
    gender: gender || undefined,
    favorite: favorite === "" ? undefined : favorite === "true",
  };
}

type ActorProps = {
  filters: ActorFilters;
  categories: Schemas["Category"][];
  apply: (value: ActorFilters) => void;
};
type MenuProps = ActorProps & { q?: string };

function ActorFilterPanel({
  filters,
  categories,
  apply,
  q,
  close,
}: MenuProps & { close: () => void }) {
  const [draft, setDraft] = useState(filters);
  const query = { q, ...actorFilterQuery(draft), pageSize: 1 };
  const count = useQuery({
    queryKey: ["actor-filter-count", query],
    queryFn: async ({ signal }) =>
      (await unwrap(api.GET("/api/people", { params: { query }, signal })))
        .total,
    retry: false,
  });
  return (
    <FilterPanel
      title="筛选演员"
      close={close}
      reset={() => setDraft(emptyActorFilters)}
      apply={() => apply(draft)}
      submitLabel={
        count.isError ? "应用筛选" : "查看 " + (count.data ?? "…") + " 位演员"
      }
    >
      <div className="work-filter-selects">
        <Field label="所属分类" htmlFor="actor-filter-category">
          <Select
            id="actor-filter-category"
            label="所属分类"
            variant="simple"
            options={categoryOptions(categories)}
            value={draft.categoryId}
            onValueChange={(categoryId) => setDraft({ ...draft, categoryId })}
          />
        </Field>
      </div>
      <FilterChoices
        label="收藏状态"
        options={favoriteOptions}
        value={draft.favorite}
        onChange={(favorite) => setDraft({ ...draft, favorite })}
      />
      <FilterChoices
        label="演员性别"
        options={genders}
        value={draft.gender}
        onChange={(gender) => setDraft({ ...draft, gender })}
      />
    </FilterPanel>
  );
}

export function ActorFilterMenu(props: MenuProps) {
  return (
    <FilterMenu title="筛选演员" filters={props.filters}>
      {(close) => <ActorFilterPanel {...props} close={close} />}
    </FilterMenu>
  );
}

export function ActorFilterSummary({ filters, categories, apply }: ActorProps) {
  const labels = {
    categoryId:
      categories.find((c) => c.id === filters.categoryId)?.name ?? "所属分类",
    favorite: favoriteOptions.find((o) => o.value === filters.favorite)?.label,
    gender: "性别 · " + genders.find((o) => o.value === filters.gender)?.label,
  };
  return (
    <FilterTags
      filters={filters}
      apply={apply}
      labels={labels}
      empty={emptyActorFilters}
    />
  );
}
