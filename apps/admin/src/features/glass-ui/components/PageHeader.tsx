import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "基础标题",
      preview: <UI.PageHeader title="影片资料库" />,
      code: '<PageHeader title="影片资料库" />',
    },
    {
      title: "数量与操作",
      preview: (
        <UI.PageHeader
          title="影片资料库"
          description="105 部"
          actions={<UI.Button variant="primary">添加资料</UI.Button>}
        />
      ),
      code: '<PageHeader\n  title="影片资料库"\n  description="105 部"\n  actions={<Button variant="primary">添加资料</Button>}\n/>',
    },
  ],
  props: [
    ["title", "ReactNode", "必填", "页面主标题"],
    ["description", "ReactNode", "—", "数量、说明或辅助信息"],
    ["actions", "ReactNode", "—", "右侧操作，窄屏自动换行"],
  ],
} satisfies ComponentReference;
