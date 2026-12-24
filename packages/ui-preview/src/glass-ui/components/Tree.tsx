import { useState } from "react";
import type { ComponentReference } from "../Reference";
import { DirectoryExample } from "../Scenarios";

function SingleDirectory() {
  const [path, setPath] = useState("");
  return (
    <div className="glass-demo-form">
      <DirectoryExample onSelect={setPath} />
      <output>{path || "尚未选择"}</output>
    </div>
  );
}

export default {
  examples: [
    {
      title: "展开与勾选",
      preview: <DirectoryExample />,
      code: '<Tree\n  label="示例目录"\n  nodes={nodes}\n  expandedKeys={expanded}\n  onExpandedChange={setExpanded}\n  checkedKeys={checked}\n  onCheckedChange={setChecked}\n/>',
    },
    {
      title: "只选择目录",
      preview: <SingleDirectory />,
      code: '<Tree\n  label="选择目录"\n  nodes={nodes}\n  selectedKey={selected}\n  onSelect={setSelected}\n/>',
    },
  ],
  props: [
    ["label", "string", "必填", "树区域的无障碍名称"],
    ["nodes", "TreeNode[]", "必填", "树形数据"],
    ["expandedKeys", "string[]", "—", "控制展开节点"],
    ["onExpandedChange", "(keys: string[]) => void", "—", "展开变化时通知"],
    ["selectedKey", "string", "—", "当前选择"],
    ["onSelect", "(key: string) => void", "—", "选中节点时通知"],
    ["checkedKeys", "string[]", "—", "勾选节点列表"],
    ["onCheckedChange", "(keys: string[]) => void", "—", "传入后启用独立勾选"],
  ],
  nested: [
    {
      title: "TreeNode",
      rows: [
        ["key", "string", "必填", "节点标识"],
        ["title", "ReactNode", "必填", "显示内容"],
        ["children", "TreeNode[]", "—", "子节点"],
        ["isLeaf", "boolean", "—", "叶子节点标记"],
        ["disabled / disableCheckbox", "boolean", "false", "禁用节点或勾选"],
        ["selectable", "boolean", "true", "是否允许选中"],
      ],
    },
  ],
} satisfies ComponentReference;
