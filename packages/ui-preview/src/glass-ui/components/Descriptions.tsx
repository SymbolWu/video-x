import * as UI from "@video-x/glass-ui";
import type { ComponentReference } from "../Reference";

export default {
  examples: [
    {
      title: "概要字段",
      preview: (
        <UI.Descriptions
          items={[
            { key: "title", label: "片名", value: "潮汐来信" },
            { key: "id", label: "编号", value: "VX-001" },
            { key: "date", label: "发行日期", value: "2026-12-11" },
          ]}
        />
      ),
      code: '<Descriptions\n  items={[\n    { key: "title", label: "片名", value: "潮汐来信" },\n    { key: "id", label: "编号", value: "VX-001" },\n    { key: "date", label: "发行日期", value: "2026-12-11" },\n  ]}\n/>',
    },
    {
      title: "长文本和自定义内容",
      preview: (
        <UI.Descriptions
          items={[
            {
              key: "path",
              label: "路径",
              value: <code>Library/纪录片/海岸线/潮汐来信.mp4</code>,
            },
            {
              key: "status",
              label: "状态",
              value: (
                <UI.Tag variant="status" tone="success" dot>
                  在线
                </UI.Tag>
              ),
            },
          ]}
        />
      ),
      code: '<Descriptions\n  items={[\n    {\n      key: "path",\n      label: "路径",\n      value: <code>Library/纪录片/海岸线/潮汐来信.mp4</code>,\n    },\n    {\n      key: "status",\n      label: "状态",\n      value: (\n        <Tag variant="status" tone="success" dot>\n          在线\n        </Tag>\n      ),\n    },\n  ]}\n/>',
    },
  ],
  props: [
    [
      "items",
      "readonly { key: string; label: ReactNode; value: ReactNode }[]",
      "必填",
      "字段标识、标签与内容",
    ],
  ],
} satisfies ComponentReference;
