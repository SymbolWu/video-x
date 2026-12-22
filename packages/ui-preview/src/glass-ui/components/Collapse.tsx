import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

const items = [
  {
    key: "path",
    label: "整理目标",
    children: "Media/Library/沿海纪录/潮汐来信.mp4",
  },
  { key: "probe", label: "文件探测", children: "1080p / H.264" },
];

export default {
  examples: [
    {
      title: "独立展开面板",
      preview: <UI.Collapse items={items} />,
      code: "<Collapse items={items} />",
    },
    {
      title: "默认展开",
      preview: (
        <UI.Collapse
          items={[
            { key: "info", label: "文件信息", children: "1080p / H.264" },
          ]}
          defaultOpen={["info"]}
        />
      ),
      code: '<Collapse\n  items={[{ key: "info", label: "文件信息", children: "1080p / H.264" }]}\n  defaultOpen={["info"]}\n/>',
    },
  ],
  props: [
    [
      "items",
      "{ key: string; label: ReactNode; children: ReactNode }[]",
      "必填",
      "折叠面板列表",
    ],
    ["defaultOpen", "string[]", "—", "初始展开的面板标识"],
  ],
} satisfies ComponentReference;
