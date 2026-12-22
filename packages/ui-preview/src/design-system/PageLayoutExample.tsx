import { useState } from "react";
import {
  Button,
  Checkbox,
  EmptyState,
  Icon,
  PageLayout,
  SearchField,
  Select,
} from "@video-x/ui";

const categories = [
  { value: "", label: "全部分类" },
  { value: "drama", label: "剧情" },
  { value: "documentary", label: "纪录片" },
];

export function PageLayoutExample() {
  const [showActions, setShowActions] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  return (
    <div className="ds-stack">
      <div className="ds-row" role="group" aria-label="布局示例选项">
        <Checkbox
          label="显示页头操作"
          checked={showActions}
          onChange={(event) => setShowActions(event.target.checked)}
        />
        <Checkbox
          label="显示筛选区"
          checked={showFilters}
          onChange={(event) => setShowFilters(event.target.checked)}
        />
      </div>
      <div className="ds-page-layout-preview" data-vx-density="compact">
        <PageLayout
          headingLevel={3}
          title="影片资料"
          subtitle="浏览和维护片库中的影片资料。"
          actions={
            showActions && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch("");
                  setCategory("");
                }}
              >
                重置示例
              </Button>
            )
          }
          filters={
            showFilters && (
              <>
                <SearchField
                  label="示例影片关键词"
                  placeholder="搜索片名或编号"
                  value={search}
                  onValueChange={setSearch}
                />
                <Select
                  label="示例影片分类"
                  options={categories}
                  value={category}
                  onValueChange={setCategory}
                />
              </>
            )
          }
        >
          <EmptyState title="暂无影片" icon={<Icon name="film" size={24} />} />
        </PageLayout>
      </div>
    </div>
  );
}
