import { useState } from "react";
import * as UI from "@video-x/glass-ui";
import { films } from "../data";
import type { ComponentReference } from "../Reference";

const categories = [
  { value: "all", label: "全部分类" },
  ...Array.from(new Set(films.map((film) => film.genre)), (genre) => ({
    value: genre,
    label: genre,
  })),
];

function LayoutExample() {
  const [showActions, setActions] = useState(true);
  const [showFilters, setFilters] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const results = films.filter(
    (film) =>
      film.title.includes(query.trim()) &&
      (category === "all" || film.genre === category),
  );
  function reset() {
    setFilters(true);
    setQuery("");
    setCategory("all");
  }
  return (
    <div className="glass-doc-layout">
      <div className="glass-demo-actions">
        <UI.Checkbox
          label="显示页头操作"
          checked={showActions}
          onCheckedChange={setActions}
        />
        <UI.Checkbox
          label="显示筛选区"
          checked={showFilters}
          onCheckedChange={setFilters}
        />
      </div>
      <UI.PageLayout
        header={
          <UI.PageHeader
            title="影片资料库"
            description={results.length + " 部"}
            actions={
              showActions && <UI.Button onClick={reset}>重置示例</UI.Button>
            }
          />
        }
        filters={
          showFilters && (
            <>
              <UI.SearchField
                label="示例影片关键词"
                placeholder="搜索片名"
                value={query}
                onValueChange={setQuery}
              />
              <UI.Select
                label="示例影片分类"
                value={category}
                options={categories}
                onValueChange={setCategory}
              />
            </>
          )
        }
      >
        <UI.Card title="筛选结果">
          {results.length ? (
            <div className="glass-demo-actions">
              {results.map((film) => (
                <UI.Tag key={film.id}>{film.title}</UI.Tag>
              ))}
            </div>
          ) : (
            <UI.Empty
              title="没有匹配的影片"
              action={<UI.Button onClick={reset}>清空筛选</UI.Button>}
            />
          )}
        </UI.Card>
      </UI.PageLayout>
    </div>
  );
}

export default {
  examples: [
    {
      title: "含筛选区的列表",
      preview: <LayoutExample />,
      description:
        "试着隐藏页头操作或筛选区。收起筛选区会保留当前的关键词和分类。",
      code: '<PageLayout\n  header={<PageHeader title="影片资料库" actions={showActions && <Button onClick={reset}>重置示例</Button>} />}\n  filters={showFilters && <SearchField label="搜索片名" value={query} onValueChange={setQuery} />}\n>\n  <Card title="筛选结果">{results}</Card>\n</PageLayout>',
    },
    {
      title: "省略筛选区",
      preview: (
        <UI.PageLayout header={<UI.PageHeader title="收藏夹" />}>
          <UI.Card>
            <UI.Empty title="暂无收藏" />
          </UI.Card>
        </UI.PageLayout>
      ),
      code: '<PageLayout header={<PageHeader title="收藏夹" />}>\n  <Card>\n    <Empty title="暂无收藏" />\n  </Card>\n</PageLayout>',
    },
  ],
  props: [
    ["header", "ReactNode", "必填", "标题及页面级操作"],
    ["filters", "ReactNode", "—", "可选工具栏"],
    ["children", "ReactNode", "必填", "列表或内容区"],
  ],
} satisfies ComponentReference;
