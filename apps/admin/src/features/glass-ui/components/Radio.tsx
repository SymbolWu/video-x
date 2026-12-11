import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "同组单选",
      preview: (
        <div className="glass-demo-actions">
          <UI.Radio
            label="横图"
            name="doc-view"
            value="landscape"
            defaultChecked
          />
          <UI.Radio label="列表" name="doc-view" value="list" />
          <UI.Radio label="海报" name="doc-view" value="poster" disabled />
        </div>
      ),
      code: '<>\n  <Radio label="横图" name="doc-view" value="landscape" defaultChecked />\n  <Radio label="列表" name="doc-view" value="list" />\n  <Radio label="海报" name="doc-view" value="poster" disabled />\n</>',
    },
  ],
  props: [
    ["label", "ReactNode", "必填", "选项文字"],
    ["name", "string", "—", "同组单选框共用名称"],
    ["value", "string", "—", "表单提交时的选项值"],
    ["checked / defaultChecked", "boolean", "false", "受控或初始选中"],
    ["onCheckedChange", "(checked: boolean) => void", "—", "选中变化"],
    ["disabled", "boolean", "false", "禁用该选项"],
    [
      "其余属性",
      "InputHTMLAttributes<HTMLInputElement>",
      "—",
      "支持 required、id 等",
    ],
  ],
} satisfies ComponentReference;
