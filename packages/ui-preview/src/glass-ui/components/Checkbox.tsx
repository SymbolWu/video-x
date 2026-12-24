import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function ControlledCheckbox() {
  const [checked, setChecked] = useState(false);
  return (
    <div className="glass-demo-actions">
      <UI.Checkbox
        label="已确认"
        checked={checked}
        onCheckedChange={setChecked}
      />
      <span role="status">{checked ? "已选" : "未选"}</span>
    </div>
  );
}

export default {
  examples: [
    {
      title: "勾选和禁用",
      preview: (
        <div className="glass-demo-actions">
          <UI.Checkbox label="封面" defaultChecked />
          <UI.Checkbox label="简介" />
          <UI.Checkbox label="文件离线" disabled />
        </div>
      ),
      code: '<>\n  <Checkbox label="封面" defaultChecked />\n  <Checkbox label="简介" />\n  <Checkbox label="文件离线" disabled />\n</>',
    },
    {
      title: "受控勾选",
      preview: <ControlledCheckbox />,
      code: '<Checkbox label="已确认" checked={checked} onCheckedChange={setChecked} />',
    },
    {
      title: "整行勾选",
      preview: <UI.Checkbox variant="card" label="周末片单" defaultChecked />,
      code: '<Checkbox variant="card" label="周末片单" defaultChecked />',
    },
  ],
  props: [
    [
      "variant",
      '"default" | "card"',
      '"default"',
      "卡片将勾选框放在行末，在玻璃面板中使用半透明底，选中时整行着色",
    ],
    ["label", "ReactNode", "必填", "选项文字"],
    ["checked / defaultChecked", "boolean", "false", "受控或初始勾选"],
    ["onCheckedChange", "(checked: boolean) => void", "—", "勾选变化"],
    ["disabled", "boolean", "false", "禁用选项"],
    [
      "其余属性",
      "InputHTMLAttributes<HTMLInputElement>",
      "—",
      "支持 name、value、required 等",
    ],
  ],
} satisfies ComponentReference;
