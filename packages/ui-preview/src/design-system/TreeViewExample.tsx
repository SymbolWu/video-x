import { useState } from "react";
import { Icon, TreeView, type TreeViewNode } from "@video-x/ui";

const folder = <Icon name="folder" size={16} />;
const nodes: TreeViewNode[] = [
  {
    key: "library",
    label: "影片资料",
    icon: folder,
    children: [
      {
        key: "documentary",
        label: "纪录片",
        icon: folder,
        children: [
          { key: "nature", label: "自然", icon: folder, detail: "8 部" },
          { key: "history", label: "历史", icon: folder, detail: "0 部" },
        ],
      },
      { key: "shorts", label: "短片", icon: folder, detail: "3 部" },
    ],
  },
];

export function TreeViewExample() {
  const [expanded, setExpanded] = useState(["library", "documentary"]);
  const [selected, setSelected] = useState("nature");
  return (
    <div className="ds-tree-example">
      <TreeView
        label="影片资料目录示例"
        nodes={nodes}
        expandedKeys={expanded}
        onExpandedChange={setExpanded}
        selectedKey={selected}
        onSelect={setSelected}
      />
    </div>
  );
}
