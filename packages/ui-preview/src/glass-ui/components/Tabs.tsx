import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

const items = [
  { key: "draft", label: "草稿", children: "待核对 3 条" },
  { key: "published", label: "已发布", children: "已发布 105 部" },
  { key: "archived", label: "已归档", disabled: true, children: "归档" },
];
function ControlledTabs() {
  const [value, setValue] = useState("draft");
  return (
    <div className="glass-demo-form">
      <UI.Tabs items={items} value={value} onValueChange={setValue} />
      <span role="status">当前项 {value}</span>
    </div>
  );
}

export default {
  examples: [
    {
      title: "初始项与禁用项",
      preview: <UI.Tabs items={items} defaultValue="draft" />,
      code: '<Tabs items={items} defaultValue="draft" />',
    },
    {
      title: "受控选择",
      preview: <ControlledTabs />,
      code: "<Tabs items={items} value={value} onValueChange={setValue} />",
    },
  ],
  props: [
    ["items", "TabItem[]", "必填", "标签及内容"],
    ["value", "string", "—", "受控的选中项 key"],
    ["defaultValue", "string", "第一项", "非受控时初始项"],
    ["onValueChange", "(key: string) => void", "—", "切换时通知"],
  ],
  nested: [
    {
      title: "TabItem",
      rows: [
        ["key", "string", "必填", "标识"],
        ["label", "ReactNode", "必填", "标签文字"],
        ["children", "ReactNode", "必填", "选中时显示的内容"],
        ["disabled", "boolean", "false", "禁用该项"],
      ],
    },
  ],
} satisfies ComponentReference;
