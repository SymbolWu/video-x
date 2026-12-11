import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "标签和提示",
      preview: (
        <UI.Field
          label="片名"
          htmlFor="doc-title"
          required
          hint="输入影片的原始名称"
        >
          <UI.Input
            id="doc-title"
            required
            aria-describedby="doc-title-description"
          />
        </UI.Field>
      ),
      code: '<Field label="片名" htmlFor="doc-title" required hint="输入影片的原始名称">\n  <Input id="doc-title" required aria-describedby="doc-title-description" />\n</Field>',
    },
    {
      title: "校验错误",
      preview: (
        <UI.Field label="编号" htmlFor="doc-code" error="请输入编号">
          <UI.Input
            id="doc-code"
            aria-invalid
            aria-describedby="doc-code-description"
          />
        </UI.Field>
      ),
      code: '<Field label="编号" htmlFor="doc-code" error="请输入编号">\n  <Input id="doc-code" aria-invalid aria-describedby="doc-code-description" />\n</Field>',
    },
  ],
  props: [
    ["label", "ReactNode", "必填", "控件的可访问标签"],
    ["htmlFor", "string", "必填", "关联控件 id"],
    [
      "required",
      "boolean",
      "false",
      "显示必填标记，原生 required 在控件上设置",
    ],
    ["hint", "ReactNode", "—", "输入提示"],
    ["error", "ReactNode", "—", "校验错误，存在时优先显示"],
    ["children", "ReactNode", "必填", "输入组件"],
  ],
} satisfies ComponentReference;
