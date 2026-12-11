import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "默认、无边框与错误",
      preview: (
        <div className="glass-demo-form">
          <UI.Input aria-label="片名" placeholder="输入片名" />
          <UI.Input aria-label="无边框片名" placeholder="无边框" borderless />
          <UI.Input aria-label="错误提示示例" placeholder="必填" aria-invalid />
        </div>
      ),
      code: '<>\n  <Input aria-label="片名" placeholder="输入片名" />\n  <Input aria-label="无边框片名" placeholder="无边框" borderless />\n  <Input aria-label="错误提示示例" placeholder="必填" aria-invalid />\n</>',
    },
    {
      title: "禁用与只读",
      preview: (
        <div className="glass-demo-form">
          <UI.Input aria-label="禁用编号" defaultValue="VX-001" disabled />
          <UI.Input aria-label="只读编号" value="VX-002" readOnly />
        </div>
      ),
      code: '<>\n  <Input aria-label="禁用编号" defaultValue="VX-001" disabled />\n  <Input aria-label="只读编号" value="VX-002" readOnly />\n</>',
    },
  ],
  props: [
    ["borderless", "boolean", "false", "隐藏默认描边，保留焦点"],
    ["className", "string", "—", "额外样式类"],
    ["value / defaultValue", "string", "—", "受控或初始文本"],
    ["onChange", "ChangeEventHandler<HTMLInputElement>", "—", "输入时通知"],
    ["placeholder", "string", "—", "空值提示"],
    ["disabled / readOnly", "boolean", "false", "禁用或只读"],
    ["maxLength", "number", "—", "最大字符数"],
    ["其余属性", "RcInputProps", "—", "透传 rc Input 及原生输入能力"],
  ],
} satisfies ComponentReference;
