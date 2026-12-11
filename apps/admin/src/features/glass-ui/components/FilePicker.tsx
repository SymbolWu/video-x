import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";
import { MediaExample } from "../Scenarios";

function SingleFile() {
  const [name, setName] = useState("");
  return (
    <div className="glass-demo-actions">
      <UI.FilePicker
        label="选择样片"
        accept=".mp4,.mkv"
        onFiles={(files) => setName(files[0]?.name ?? "")}
      />
      <UI.FilePicker disabled label="选择文件" onFiles={() => undefined} />
      <span role="status">{name}</span>
    </div>
  );
}

export default {
  examples: [
    {
      title: "选择多张图片",
      preview: <MediaExample kind="files" />,
      code: '<FilePicker\n  accept="image/*"\n  multiple\n  label="选择封面图片"\n  onFiles={setFiles}\n/>',
    },
    {
      title: "单选和禁用",
      preview: <SingleFile />,
      code: '<>\n  <FilePicker accept=".mp4,.mkv" label="选择样片" onFiles={setFiles} />\n  <FilePicker disabled label="选择文件" onFiles={setFiles} />\n</>',
    },
  ],
  props: [
    ["label", "string", '"选择文件"', "触发按钮名称"],
    ["accept", "string", "—", "系统选择器的文件类型过滤"],
    ["multiple", "boolean", "false", "允许多选"],
    ["disabled", "boolean", "false", "禁用触发"],
    ["onFiles", "(files: File[]) => void", "必填", "将选中的文件交给调用方"],
  ],
} satisfies ComponentReference;
