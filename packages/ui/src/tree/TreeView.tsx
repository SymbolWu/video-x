import { lazy, Suspense, type ReactNode } from "react";
import type { TreeProps } from "rc-tree";
import { Icon } from "../icon/Icon";
import { Spinner } from "../feedback/Spinner";

const Tree = lazy(async () => {
  const { default: RcTree } = await import("rc-tree");
  return {
    default: (props: TreeProps<TreeViewNode>) => <RcTree {...props} />,
  };
});

export interface TreeViewNode {
  key: string;
  label: string;
  icon?: ReactNode;
  detail?: ReactNode;
  isLeaf?: boolean;
  disableCheckbox?: boolean;
  children?: TreeViewNode[];
}

type TreeViewProps = {
  label: string;
  nodes: TreeViewNode[];
  expandedKeys: string[];
  onExpandedChange: (keys: string[]) => void;
  selectedKey?: string;
  onSelect: (key: string) => void;
  checkedKeys?: string[];
  onCheck?: (key: string) => void;
  disabled?: boolean;
};

export function TreeView({
  label,
  nodes,
  expandedKeys,
  onExpandedChange,
  selectedKey,
  onSelect,
  checkedKeys,
  onCheck,
  disabled,
}: TreeViewProps) {
  const checked = new Set(checkedKeys);
  function describe(items: TreeViewNode[], level: number): TreeViewNode[] {
    return items.map((node, index) => ({
      ...node,
      "aria-level": level,
      "aria-posinset": index + 1,
      "aria-setsize": items.length,
      "aria-selected": node.key === selectedKey,
      "aria-checked":
        onCheck && !node.disableCheckbox ? checked.has(node.key) : undefined,
      "aria-disabled": disabled || undefined,
      children: node.children && describe(node.children, level + 1),
    }));
  }

  return (
    <Suspense fallback={<Spinner label="加载树结构" />}>
      <Tree
        prefixCls="vx-tree"
        aria-label={label}
        disabled={disabled}
        focusable={!disabled}
        virtual={false}
        showIcon={false}
        treeData={describe(nodes, 1)}
        expandedKeys={expandedKeys}
        onExpand={(keys) => onExpandedChange(keys.map(String))}
        selectedKeys={selectedKey === undefined ? [] : [selectedKey]}
        onSelect={(_, { node }) => onSelect(node.key)}
        checkable={!!onCheck}
        checkStrictly
        checkedKeys={checkedKeys ?? []}
        onCheck={(_, { node }) => onCheck?.(node.key)}
        switcherIcon={({ isLeaf }) =>
          isLeaf ? null : <Icon name="chevronRight" size={14} />
        }
        titleRender={({ label: title, icon, detail }) => (
          <span className="vx-tree-label">
            {icon}
            <span>{title}</span>
            {detail != null && <span className="vx-tree-detail">{detail}</span>}
          </span>
        )}
      />
    </Suspense>
  );
}
