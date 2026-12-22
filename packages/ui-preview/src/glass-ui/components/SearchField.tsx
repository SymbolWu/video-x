import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function SearchExample() {
  const [query, setQuery] = useState("");
  return (
    <div className="glass-demo-form">
      <UI.SearchField
        label="搜索片名"
        placeholder="搜索片名"
        onSearch={setQuery}
      />
      {query && <small role="status">已提交「{query}」</small>}
    </div>
  );
}

export default {
  examples: [
    {
      title: "输入、提交与清空",
      preview: <SearchExample />,
      code: '<SearchField label="搜索片名" onSearch={setQuery} />',
    },
    {
      title: "无边框与禁用",
      preview: (
        <div className="glass-demo-form">
          <UI.SearchField
            borderless
            label="无边框搜索"
            placeholder="搜索影片"
            onSearch={() => undefined}
          />
          <UI.SearchField label="禁用搜索" disabled defaultValue="潮汐来信" />
        </div>
      ),
      code: '<>\n  <SearchField\n    borderless\n    label="无边框搜索"\n    placeholder="搜索影片"\n    onSearch={() => undefined}\n  />\n  <SearchField label="禁用搜索" disabled defaultValue="潮汐来信" />\n</>',
    },
  ],
  props: [
    ["label", "string", '"搜索"', "搜索框和提交按钮名称"],
    ["value / defaultValue", "string", '""', "受控或初始关键词"],
    ["placeholder", "string", "—", "空值提示"],
    ["onValueChange", "(text: string) => void", "—", "输入内容变化"],
    [
      "onSearch",
      "(text: string) => void",
      "—",
      "回车或按钮提交，清空时收到空字符串",
    ],
    ["borderless", "boolean", "false", "隐藏默认描边"],
    ["disabled", "boolean", "false", "禁用输入和按钮"],
  ],
} satisfies ComponentReference;
