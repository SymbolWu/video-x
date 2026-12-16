import { Divider, Icon, Segmented } from "@video-x/glass-ui";
import { WorkSort, type Order } from "./WorkSort";
import "./media-catalog-filters.css";

export type ListOrder = Order<"createdAt" | "year" | "count">;

const views = [
  { value: "backdrop", label: "横图", icon: "landscape" },
  { value: "table", label: "列表", icon: "list" },
] as const;

export type FilmView = (typeof views)[number]["value"];

export function MediaCatalogDisplay({
  order,
  apply,
  kind,
  filmView,
}: {
  order: ListOrder;
  apply: (order: ListOrder) => void;
  kind: "people" | "media" | "franchises" | "collections";
  filmView?: { value: FilmView; onChange: (value: FilmView) => void };
}) {
  return (
    <div className="media-catalog-display">
      <Divider vertical decorative />
      <WorkSort
        labels={
          kind === "collections"
            ? { createdAt: "创建时间", count: "影片数量" }
            : undefined
        }
        options={
          kind === "media"
            ? ["createdAt", "year"]
            : kind === "collections"
              ? ["createdAt", "count"]
              : ["count", "createdAt"]
        }
        defaultOrder={{
          sort:
            kind === "media" || kind === "collections" ? "createdAt" : "count",
          direction: "desc",
        }}
        order={order}
        apply={apply}
      />
      {filmView && (
        <>
          <Divider vertical decorative />
          <Segmented
            label="影片展示方式"
            value={filmView.value}
            onValueChange={filmView.onChange}
            options={views.map(({ value, label, icon }) => ({
              value,
              label: (
                <span className="media-view-label">
                  <Icon name={icon} size={15} />
                  {label}
                </span>
              ),
            }))}
          />
        </>
      )}
    </div>
  );
}
