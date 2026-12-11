import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    { title: "默认加载状态", preview: <UI.Spinner />, code: "<Spinner />" },
    {
      title: "提供任务名称",
      preview: <UI.Spinner label="正在读取剧照" />,
      code: '<Spinner label="正在读取剧照" />',
    },
  ],
  props: [["label", "string", '"加载中"', "显示及播报的加载文字"]],
} satisfies ComponentReference;
