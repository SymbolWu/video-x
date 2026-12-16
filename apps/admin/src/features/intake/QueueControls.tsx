import {
  useLayoutEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  Alert,
  Button,
  Checkbox,
  Field,
  Icon,
  Input,
  Modal,
  Select,
  Tree,
  type TreeNode,
} from "@video-x/glass-ui";
import type { TreeView, TreeViewNode } from "@video-x/ui";

export function QueueDialog({
  title,
  close,
  description,
  footer,
  className = "",
  children,
  width = 720,
}: {
  title: string;
  close: () => void;
  description?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  width?: number;
}) {
  // Queue dialogs unmount immediately on cancel or success, before rc-dialog's exit animation.
  const [trigger] = useState(() => document.activeElement);
  useLayoutEffect(
    () => () => {
      queueMicrotask(() => {
        if (
          document.activeElement === document.body &&
          trigger instanceof HTMLElement &&
          trigger.isConnected
        )
          trigger.focus({ preventScroll: true });
      });
    },
    [trigger],
  );
  return (
    <Modal
      open
      title={<h2>{title}</h2>}
      onClose={close}
      width={width}
      footer={footer}
      className={"intake-dialog glass-ui-controls " + className}
    >
      {description && <p className="queue-dialog-description">{description}</p>}
      {children}
    </Modal>
  );
}

export function QueueError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert tone="danger">
      {typeof error === "string"
        ? error
        : error instanceof Error
          ? error.message
          : "请求失败，请重试"}
    </Alert>
  );
}

function QueueTree({
  nodes,
  onCheck,
  ...props
}: ComponentProps<typeof TreeView>) {
  function items(entries: TreeViewNode[], level = 1): TreeNode[] {
    return entries.map(({ label, icon, detail, children, ...node }, index) => ({
      ...node,
      "aria-level": level,
      "aria-posinset": index + 1,
      "aria-setsize": entries.length,
      "aria-selected": props.selectedKey === node.key,
      "aria-checked":
        onCheck && !node.disableCheckbox
          ? props.checkedKeys?.includes(node.key)
          : undefined,
      title: (
        <span className="queue-tree-label">
          {icon}
          <span>{label}</span>
          {detail != null && <small>{detail}</small>}
        </span>
      ),
      children: children && items(children, level + 1),
    }));
  }
  return (
    <Tree
      {...props}
      nodes={items(nodes)}
      onCheckedChange={onCheck ? (_, key) => onCheck(key) : undefined}
    />
  );
}

export const queueControls = {
  Button,
  Checkbox,
  Field,
  Icon,
  Input,
  Select,
  Modal: QueueDialog,
  TreeView: QueueTree,
  ErrorNotice: QueueError,
};
