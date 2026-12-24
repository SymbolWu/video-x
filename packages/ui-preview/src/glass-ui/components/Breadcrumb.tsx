import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function ActionBreadcrumb() {
  const [message, setMessage] = useState("");
  return (
    <div className="glass-demo-form">
      <UI.Breadcrumb
        truncateCurrent
        items={[
          { label: "返回", onClick: () => setMessage("已请求返回") },
          { label: "潮汐来信" },
        ]}
      />
      <span role="status">{message}</span>
    </div>
  );
}

export default {
  examples: [
    {
      title: "页面层级",
      preview: (
        <UI.Breadcrumb
          items={[
            { label: "片库", href: "#scenarios" },
            { label: "纪录片", href: "#component-table" },
            { label: "潮汐来信" },
          ]}
        />
      ),
      code: '<Breadcrumb\n  items={[\n    { label: "片库", href: "#scenarios" },\n    { label: "纪录片", href: "#component-table" },\n    { label: "潮汐来信" },\n  ]}\n/>',
    },
    {
      title: "回调项与当前位置",
      preview: <ActionBreadcrumb />,
      code: '<Breadcrumb truncateCurrent\n  items={[{ label: "返回", onClick: back }, { label: "潮汐来信" }]}\n/>',
    },
  ],
  props: [
    ["truncateCurrent", "boolean", "false", "宽度不足时省略当前页的长标题"],
    ["items", "readonly BreadcrumbItem[]", "必填", "最后一项显示为当前位置"],
    ["label", "string", '"当前位置"', "导航的无障碍名称"],
  ],
  nested: [
    {
      title: "BreadcrumbItem",
      rows: [
        ["label", "ReactNode", "必填", "节点名称"],
        ["href", "string", "—", "链接节点的目标"],
        ["onClick", "() => void", "—", "无链接时以按钮触发操作"],
      ],
    },
  ],
} satisfies ComponentReference;
