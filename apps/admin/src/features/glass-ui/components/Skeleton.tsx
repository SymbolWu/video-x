import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "保留文本空间",
      preview: <UI.Skeleton label="正在读取影片资料" />,
      code: '<Skeleton label="正在读取影片资料" />',
    },
    {
      title: "调整行数",
      preview: <UI.Skeleton label="正在读取详细资料" rows={6} />,
      code: '<Skeleton label="正在读取详细资料" rows={6} />',
    },
  ],
  props: [
    ["label", "string", '"加载中"', "加载状态的无障碍名称"],
    ["rows", "number", "3", "骨架占位行数"],
  ],
} satisfies ComponentReference;
