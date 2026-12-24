import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "常用文本域",
      preview: (
        <div className="glass-demo-form">
          <UI.Textarea aria-label="影片简介" placeholder="输入简介" rows={4} />
          <UI.Textarea
            aria-label="无边框备注"
            borderless
            placeholder="无边框备注"
          />
        </div>
      ),
      code: '<>\n  <Textarea aria-label="影片简介" placeholder="输入简介" rows={4} />\n  <Textarea aria-label="无边框备注" borderless placeholder="无边框备注" />\n</>',
    },
    {
      title: "根据内容调整高度",
      preview: (
        <UI.Textarea
          aria-label="自动调整高度的简介"
          autoSize={{ minRows: 2, maxRows: 5 }}
          defaultValue="增加几行文字，观察高度。"
        />
      ),
      code: '<Textarea\n  aria-label="自动调整高度的简介"\n  autoSize={{ minRows: 2, maxRows: 5 }}\n  defaultValue="增加几行文字，观察高度。"\n/>',
    },
  ],
  props: [
    ["borderless", "boolean", "false", "隐藏默认描边"],
    ["className", "string", "—", "额外样式类"],
    ["rows", "number", "—", "初始行数"],
    ["value / defaultValue", "string", "—", "受控或初始文本"],
    [
      "autoSize",
      "boolean | { minRows?: number; maxRows?: number }",
      "—",
      "按内容调整高度",
    ],
    ["disabled / readOnly", "boolean", "false", "禁用或只读"],
    ["maxLength", "number", "—", "最大字符数"],
    ["其余属性", "TextAreaProps", "—", "透传 rc TextArea 及原生文本域属性"],
  ],
} satisfies ComponentReference;
