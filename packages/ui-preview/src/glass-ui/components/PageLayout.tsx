import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

function LayoutExample() {
  return (
    <UI.PageLayout
      header={
        <UI.PageHeader
          title="影片资料库"
          description="105 部"
          actions={<UI.Button variant="primary">添加资料</UI.Button>}
        />
      }
      filters={<UI.SearchField label="搜索影片" onSearch={() => undefined} />}
    >
      <UI.Card title="结果">
        <UI.SectionHeader title="最近加入" description="按添加时间排列" />
        <UI.Divider decorative />
        <UI.Tag variant="status" tone="accent">
          4K UHD
        </UI.Tag>
      </UI.Card>
    </UI.PageLayout>
  );
}

export default {
  examples: [
    {
      title: "含筛选区的列表",
      preview: <LayoutExample />,
      code: '<PageLayout\n  header={<PageHeader title="影片资料库" />}\n  filters={<SearchField label="搜索影片" onSearch={search} />}\n>\n  <Card title="结果">影片列表</Card>\n</PageLayout>',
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
