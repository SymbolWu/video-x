import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "无标题",
      preview: <UI.Card>影片资料已同步。</UI.Card>,
      code: "<Card>影片资料已同步。</Card>",
    },
    {
      title: "标题与操作",
      preview: (
        <UI.Card
          title="资料摘要"
          actions={
            <UI.Button size="xs" href="#scenarios">
              查看详情
            </UI.Button>
          }
        >
          潮汐来信 · 纪录片
        </UI.Card>
      ),
      code: '<Card\n  title="资料摘要"\n  actions={<Button size="xs" href="#scenarios">查看详情</Button>}\n>\n  潮汐来信 · 纪录片\n</Card>',
    },
  ],
  props: [
    ["title", "ReactNode", "—", "显示卡片标题"],
    ["actions", "ReactNode", "—", "标题栏右侧操作"],
    ["solid", "boolean", "false", "2.0 默认使用磨砂背景，开启后使用实底和描边"],
    ["children", "ReactNode", "必填", "卡片内容"],
  ],
} satisfies ComponentReference;
