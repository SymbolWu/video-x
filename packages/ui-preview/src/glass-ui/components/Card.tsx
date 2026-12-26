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
    {
      title: "轻透卡片",
      preview: (
        <UI.Card variant="subtle" title="片库概览">
          210 部影片 · 278 位演员 · 6 个系列
        </UI.Card>
      ),
      code: '<Card variant="subtle" title="片库概览">\n  210 部影片 · 278 位演员 · 6 个系列\n</Card>',
    },
    {
      title: "紧凑标题",
      preview: (
        <UI.Card compactHeader title="播放版本">
          原版 · 1080p
        </UI.Card>
      ),
      code: '<Card compactHeader title="播放版本">原版 · 1080p</Card>',
    },
  ],
  props: [
    [
      "compactHeader",
      "boolean",
      "false",
      "收起标题与正文之间的间距，隐藏实底卡片的标题分隔线",
    ],
    ["title", "ReactNode", "—", "卡片标题，默认与正文相隔 10 px，不加分隔线"],
    ["actions", "ReactNode", "—", "标题栏右侧操作"],
    [
      "variant",
      '"default" | "subtle"',
      "default",
      "默认磨砂，嵌在玻璃面板内时只叠加半透明底。轻透样式仅保留细外框，标题下方无分隔线",
    ],
    ["solid", "boolean", "false", "使用实底和外框，核对文件时保留标题分隔线"],
    ["children", "ReactNode", "必填", "卡片内容"],
  ],
} satisfies ComponentReference;
