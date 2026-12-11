import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function Choices() {
  const [view, setView] = useState("landscape");
  return (
    <div className="glass-demo-form">
      <UI.ChoiceCard
        name="doc-card-view"
        value="landscape"
        title="横图"
        description="显示影片横版封面"
        checked={view === "landscape"}
        onSelect={() => setView("landscape")}
      />
      <UI.ChoiceCard
        name="doc-card-view"
        value="list"
        title="列表"
        description="显示影片资料行"
        checked={view === "list"}
        onSelect={() => setView("list")}
      />
      <UI.ChoiceCard
        name="doc-card-view"
        value="poster"
        title="海报"
        description="当前不可用"
        checked={false}
        disabled
        onSelect={() => setView("poster")}
      />
    </div>
  );
}

export default {
  examples: [
    {
      title: "带说明的单选卡片",
      preview: <Choices />,
      code: '<ChoiceCard\n  name="view"\n  value="list"\n  title="列表"\n  description="显示影片资料行"\n  checked={view === "list"}\n  onSelect={() => setView("list")}\n/>',
    },
  ],
  props: [
    ["name", "string", "必填", "同组共用该名称"],
    ["value", "string", "必填", "表单值"],
    ["title", "ReactNode", "必填", "选项标题"],
    ["description", "ReactNode", "—", "辅助说明"],
    ["checked", "boolean", "必填", "当前是否选中"],
    ["disabled", "boolean", "false", "禁用选项"],
    ["onSelect", "() => void", "必填", "选中后调用"],
  ],
} satisfies ComponentReference;
