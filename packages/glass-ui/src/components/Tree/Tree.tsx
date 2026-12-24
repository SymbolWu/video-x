import {
  lazy,
  Suspense,
  useRef,
  type AriaAttributes,
  type ReactNode,
} from "react";
import type { DataNode, TreeProps } from "@rc-component/tree";
import { Spinner } from "../Spinner/Spinner";
import { Icon } from "../Icon/Icon";
import { expandMotion, useReducedMotion } from "../../shared/motion";

const RcTree = lazy(async () => {
  const { default: Tree } = await import("@rc-component/tree");
  return { default: (props: TreeProps<TreeNode>) => <Tree {...props} /> };
});

export type TreeNode = Omit<DataNode, "key" | "children"> &
  AriaAttributes & {
    key: string;
    children?: TreeNode[];
    title: ReactNode;
  };

function findNode(nodes: TreeNode[], key: string): TreeNode | undefined {
  for (const node of nodes) {
    if (node.key === key) return node;
    const child = node.children && findNode(node.children, key);
    if (child) return child;
  }
}

export function Tree({
  label,
  nodes,
  expandedKeys,
  onExpandedChange,
  selectedKey,
  onSelect,
  checkedKeys,
  onCheckedChange,
  disabled,
}: {
  label: string;
  nodes: TreeNode[];
  expandedKeys?: string[];
  onExpandedChange?: (keys: string[]) => void;
  selectedKey?: string;
  onSelect?: (key: string) => void;
  checkedKeys?: string[];
  onCheckedChange?: (keys: string[], changedKey: string) => void;
  disabled?: boolean;
}) {
  const activeKey = useRef<string>(undefined);
  const reducedMotion = useReducedMotion();
  return (
    <div
      className="glass-tree-frame"
      role="group"
      aria-label={label}
      onKeyDownCapture={(event) => {
        if (
          event.key !== "Enter" ||
          (event.target instanceof Element && event.target.closest("button")) ||
          event.nativeEvent.isComposing ||
          disabled ||
          !onSelect ||
          onCheckedChange ||
          !activeKey.current
        )
          return;
        const node = findNode(nodes, activeKey.current);
        if (!node || node.disabled || node.selectable === false) return;
        event.preventDefault();
        event.stopPropagation();
        onSelect(node.key);
      }}
    >
      <Suspense fallback={<Spinner label="加载目录树" />}>
        <RcTree
          prefixCls="glass-tree"
          disabled={disabled}
          aria-label={label}
          showIcon={false}
          virtual={false}
          motion={reducedMotion ? undefined : expandMotion}
          treeData={nodes}
          expandedKeys={expandedKeys}
          onExpand={(keys) => onExpandedChange?.(keys.map(String))}
          onActiveChange={(key) => {
            activeKey.current = key == null ? undefined : String(key);
          }}
          selectedKeys={selectedKey === undefined ? undefined : [selectedKey]}
          onSelect={(_keys, { node }) => onSelect?.(String(node.key))}
          checkable={onCheckedChange ? <Icon name="check" size={12} /> : false}
          checkStrictly
          checkedKeys={checkedKeys}
          onCheck={(keys, { node }) =>
            onCheckedChange?.(
              (Array.isArray(keys) ? keys : keys.checked).map(String),
              String(node.key),
            )
          }
          switcherIcon={({ isLeaf }) =>
            isLeaf ? null : <Icon name="chevronRight" size={14} />
          }
        />
      </Suspense>
    </div>
  );
}
