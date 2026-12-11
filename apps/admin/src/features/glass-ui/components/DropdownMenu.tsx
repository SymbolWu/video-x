import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function MenuExample({ align }: { align?: "end" }) {
  const [selection, setSelection] = useState("");
  return (
    <div className="glass-demo-actions">
      <UI.DropdownMenu
        align={align}
        trigger={<UI.Button>打开操作菜单</UI.Button>}
        items={[
          { key: "编辑资料", label: "编辑资料" },
          { key: "重新检查", label: "重新检查" },
          { key: "归档", label: "归档", danger: true },
          { key: "删除", label: "删除", disabled: true },
        ]}
        onSelect={setSelection}
      />
      {selection && <small role="status">{selection}</small>}
    </div>
  );
}

export default {
  examples: [
    {
      title: "普通、危险与禁用项",
      description: "可以用方向键浏览菜单，Esc 关闭后焦点返回按钮。",
      preview: <MenuExample />,
      code: "<DropdownMenu\n  trigger={<Button>打开操作菜单</Button>}\n  items={items}\n  onSelect={setSelection}\n/>",
    },
    {
      title: "末端对齐",
      preview: <MenuExample align="end" />,
      code: '<DropdownMenu\n  align="end"\n  trigger={<Button>打开操作菜单</Button>}\n  items={items}\n  onSelect={setSelection}\n/>',
    },
  ],
  props: [
    ["trigger", "ReactElement", "必填", "显示菜单的可聚焦控件"],
    ["items", "readonly MenuItem[]", "必填", "菜单项集合"],
    ["onSelect", "(key: string) => void", "必填", "选择操作时返回对应 key"],
    ["align", '"start" | "end"', '"start"', "相对触发器的对齐方向"],
  ],
  nested: [
    {
      title: "MenuItem",
      rows: [
        ["key", "string", "必填", "操作标识"],
        ["label", "ReactNode", "必填", "显示文本"],
        ["disabled", "boolean", "false", "禁止选择"],
        ["danger", "boolean", "false", "危险操作色"],
      ],
    },
  ],
} satisfies ComponentReference;
