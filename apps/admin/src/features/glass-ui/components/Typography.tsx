import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "三级字号",
      preview: (
        <div className="glass-demo-form">
          <UI.Typography size="title">影片资料库</UI.Typography>
          <UI.Typography size="section" as="h3">
            资料核对
          </UI.Typography>
          <UI.Typography>选择草稿后可核对和发布。</UI.Typography>
        </div>
      ),
      code: '<>\n  <Typography size="title">影片资料库</Typography>\n  <Typography size="section" as="h3">\n    资料核对\n  </Typography>\n  <Typography>选择草稿后可核对和发布。</Typography>\n</>',
    },
    {
      title: "次要信息",
      preview: (
        <UI.Typography as="span" muted>
          最后核对于 14:30
        </UI.Typography>
      ),
      code: '<Typography as="span" muted>最后核对于 14:30</Typography>',
    },
  ],
  props: [
    ["as", '"p" | "span" | "h1" | "h2" | "h3"', '"p"', "实际 HTML 标签"],
    [
      "size",
      '"body" | "section" | "title"',
      '"body"',
      "正文 13 px、分区标题 16 px、页面标题 24 px",
    ],
    ["muted", "boolean", "false", "使用次要文字色"],
    ["children", "ReactNode", "必填", "文字或行内内容"],
  ],
} satisfies ComponentReference;
